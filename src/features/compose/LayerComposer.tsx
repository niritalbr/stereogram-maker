import { useRef } from 'react';
import { useProjectStore } from '../../state/projectStore';
import type { DepthLayer } from '../../types/project';
import { ASPECT_RATIO_PRESETS } from '../../types/project';

// ── helpers ───────────────────────────────────────────────────────────────────
type Corner = 'nw' | 'ne' | 'sw' | 'se';

const CORNERS: Corner[] = ['nw', 'ne', 'sw', 'se'];

const CORNER_CURSORS: Record<Corner, string> = {
  nw: 'nw-resize',
  ne: 'ne-resize',
  sw: 'sw-resize',
  se: 'se-resize',
};

const CORNER_OFFSET: Record<Corner, React.CSSProperties> = {
  nw: { top: -5, left: -5 },
  ne: { top: -5, right: -5 },
  sw: { bottom: -5, left: -5 },
  se: { bottom: -5, right: -5 },
};

const layerHue = (layer: DepthLayer) => {
  const n = parseInt(layer.id.replace(/\D/g, ''), 10) || 0;
  return (n * 137) % 360;
};

// ── interaction state ─────────────────────────────────────────────────────────
interface MoveState {
  kind: 'move';
  pid: number;
  startCX: number;
  startCY: number;
  startPosX: number;
  startPosY: number;
  scaleW: number;
  scaleH: number;
}

interface ResizeState {
  kind: 'resize';
  corner: Corner;
  pid: number;
  startCX: number;
  startCY: number;
  startPosX: number;
  startPosY: number;
  startScaleW: number;
  startScaleH: number;
}

type InteractState = MoveState | ResizeState | null;

// ── LayerBox ──────────────────────────────────────────────────────────────────
const LayerBox = ({
  layer,
  stageRef,
  onUpdate,
}: {
  layer: DepthLayer;
  stageRef: React.RefObject<HTMLDivElement | null>;
  onUpdate: (patch: Partial<DepthLayer>) => void;
}) => {
  const posX   = layer.posX  ?? 0;
  const posY   = layer.posY  ?? 0;
  const scaleW = layer.scaleW ?? 1;
  const scaleH = layer.scaleH ?? 1;
  const stateRef = useRef<InteractState>(null);
  const hue = layerHue(layer);

  const stageSize = () => {
    const r = stageRef.current?.getBoundingClientRect();
    return { w: r?.width ?? 1, h: r?.height ?? 1 };
  };

  // ── move (box drag) ──────────────────────────────────────────────────────
  const onBoxDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    stateRef.current = {
      kind: 'move', pid: e.pointerId,
      startCX: e.clientX, startCY: e.clientY,
      startPosX: posX,   startPosY: posY,
      scaleW, scaleH,
    };
  };

  const onBoxMove = (e: React.PointerEvent) => {
    const s = stateRef.current;
    if (!s || s.kind !== 'move' || s.pid !== e.pointerId) return;
    const { w, h } = stageSize();
    const dx = (e.clientX - s.startCX) / w;
    const dy = (e.clientY - s.startCY) / h;
    onUpdate({
      posX: Math.max(0, Math.min(1 - s.scaleW, s.startPosX + dx)),
      posY: Math.max(0, Math.min(1 - s.scaleH, s.startPosY + dy)),
    });
  };

  const onBoxUp = () => { stateRef.current = null; };

  // ── resize (corner drag) ──────────────────────────────────────────────────
  const onCornerDown = (e: React.PointerEvent, corner: Corner) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    stateRef.current = {
      kind: 'resize', corner, pid: e.pointerId,
      startCX: e.clientX, startCY: e.clientY,
      startPosX: posX,   startPosY: posY,
      startScaleW: scaleW, startScaleH: scaleH,
    };
  };

  const onCornerMove = (e: React.PointerEvent) => {
    const s = stateRef.current;
    if (!s || s.kind !== 'resize' || s.pid !== e.pointerId) return;
    const { w, h } = stageSize();
    const dx = (e.clientX - s.startCX) / w;
    const dy = (e.clientY - s.startCY) / h;

    let { startPosX: nx, startPosY: ny, startScaleW: nw, startScaleH: nh } = s;

    if (s.corner.includes('e')) nw = Math.max(0.04, Math.min(1 - s.startPosX, s.startScaleW + dx));
    if (s.corner.includes('s')) nh = Math.max(0.04, Math.min(1 - s.startPosY, s.startScaleH + dy));
    if (s.corner.includes('w')) {
      const cdx = Math.max(-s.startPosX, Math.min(s.startScaleW - 0.04, dx));
      nx = s.startPosX + cdx;
      nw = s.startScaleW - cdx;
    }
    if (s.corner.includes('n')) {
      const cdy = Math.max(-s.startPosY, Math.min(s.startScaleH - 0.04, dy));
      ny = s.startPosY + cdy;
      nh = s.startScaleH - cdy;
    }

    onUpdate({ posX: nx, posY: ny, scaleW: nw, scaleH: nh });
  };

  const onCornerUp = () => { stateRef.current = null; };

  return (
    <div
      style={{
        position: 'absolute',
        left:   `${posX  * 100}%`,
        top:    `${posY  * 100}%`,
        width:  `${scaleW * 100}%`,
        height: `${scaleH * 100}%`,
        border: `2px solid hsl(${hue},55%,55%)`,
        background: layer.depthImageUrl
          ? `url(${layer.depthImageUrl}) center/cover no-repeat`
          : `hsla(${hue},55%,55%,0.15)`,
        cursor: 'move',
        boxSizing: 'border-box',
        overflow: 'visible',
        userSelect: 'none',
        touchAction: 'none',
      }}
      onPointerDown={onBoxDown}
      onPointerMove={(e) => { onBoxMove(e); onCornerMove(e); }}
      onPointerUp={() => { onBoxUp(); onCornerUp(); }}
    >
      {/* Layer label */}
      <span
        style={{
          position: 'absolute', top: 3, left: 5,
          color: '#fff', fontSize: 10, fontWeight: 700,
          textShadow: '0 1px 3px #000',
          pointerEvents: 'none', whiteSpace: 'nowrap',
        }}
      >
        {layer.name}
      </span>

      {/* Corner resize handles */}
      {CORNERS.map((corner) => (
        <div
          key={corner}
          style={{
            position: 'absolute',
            width: 10, height: 10,
            background: `hsl(${hue},55%,40%)`,
            border: '1px solid white',
            borderRadius: 2,
            cursor: CORNER_CURSORS[corner],
            ...CORNER_OFFSET[corner],
          }}
          onPointerDown={(e) => onCornerDown(e, corner)}
          onPointerMove={onCornerMove}
          onPointerUp={onCornerUp}
        />
      ))}
    </div>
  );
};

// ── LayerComposer ─────────────────────────────────────────────────────────────
export const LayerComposer = () => {
  const layers            = useProjectStore((s) => s.layers);
  const updateLayer       = useProjectStore((s) => s.updateLayer);
  const renderSettings    = useProjectStore((s) => s.renderSettings);
  const stageRef          = useRef<HTMLDivElement>(null);

  const ar = ASPECT_RATIO_PRESETS.find((p) => p.id === renderSettings.aspectRatioId) ?? ASPECT_RATIO_PRESETS[0];
  const stagePadBottom = `${(ar.h / ar.w) * 100}%`;

  const activeLayers = layers.filter((l) => l.enabled);

  return (
    <section className="panel studio-card" aria-labelledby="composer-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Layer Composer</p>
          <h2 id="composer-title">Arrange depth layers</h2>
        </div>
        <span className="badge">{activeLayers.length} active</span>
      </div>

      <p className="status-line" style={{ marginBottom: 10 }}>
        Drag a layer box to reposition it. Drag its corner handles to resize.
      </p>

      {/* Stage — matches shared aspect ratio */}
      <div className="composer-stage-wrap" style={{ paddingBottom: stagePadBottom }}>
      <div className="composer-stage" ref={stageRef}>
        {activeLayers.length === 0 && (
          <div className="composer-empty">
            No enabled layers — add one in Depth Studio
          </div>
        )}
        {activeLayers.map((layer) => (
          <LayerBox
            key={layer.id}
            layer={layer}
            stageRef={stageRef}
            onUpdate={(patch) => updateLayer(layer.id, patch)}
          />
        ))}
      </div>
      </div>

      {/* Per-layer quick-controls */}
      <div className="composer-legend">
        {layers.map((layer) => {
          const hue = layerHue(layer);
          const isFullCanvas =
            (layer.posX ?? 0) === 0 &&
            (layer.posY ?? 0) === 0 &&
            (layer.scaleW ?? 1) === 1 &&
            (layer.scaleH ?? 1) === 1;
          return (
            <div key={layer.id} className="composer-row">
              <span
                className="composer-swatch"
                style={{ background: `hsl(${hue},55%,50%)`, opacity: layer.enabled ? 1 : 0.35 }}
              />
              <span className="composer-layer-name">{layer.name}</span>
              <span className="composer-coords">
                {Math.round((layer.posX ?? 0) * 100)}%,{Math.round((layer.posY ?? 0) * 100)}%&nbsp;
                {Math.round((layer.scaleW ?? 1) * 100)}×{Math.round((layer.scaleH ?? 1) * 100)}%
              </span>
              {!isFullCanvas && (
                <button
                  type="button"
                  className="ghost-button"
                  style={{ fontSize: '0.72rem', padding: '2px 7px' }}
                  onClick={() => updateLayer(layer.id, { posX: 0, posY: 0, scaleW: 1, scaleH: 1 })}
                >
                  Reset
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
