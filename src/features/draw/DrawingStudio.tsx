import { useCallback, useEffect, useRef, useState } from 'react';
import { useProjectStore } from '../../state/projectStore';
import { ASPECT_RATIO_PRESETS } from '../../types/project';

// ── tool types ─────────────────────────────────────────────────────────────────
type DrawTool =
  | 'brush'
  | 'paint'   // additive paint — lightens existing pixels toward target depth
  | 'erase'   // subtractive — darkens toward black
  | 'smudge'  // blurs / smears existing depth
  | 'rect'
  | 'ellipse'
  | 'fill'
  | 'grad-linear'
  | 'grad-radial';

interface ToolDef { id: DrawTool; label: string; title: string }

const TOOLS: ToolDef[] = [
  { id: 'brush',       label: '✏ Brush',      title: 'Freehand brush at exact depth' },
  { id: 'paint',       label: '▲ Build',       title: 'Additive: push depth higher with each stroke' },
  { id: 'erase',       label: '▼ Erase',       title: 'Subtractive: push depth lower with each stroke' },
  { id: 'smudge',      label: '~ Smudge',      title: 'Smear / soften existing depth' },
  { id: 'rect',        label: '▭ Rect',        title: 'Filled rectangle' },
  { id: 'ellipse',     label: '○ Ellipse',     title: 'Filled ellipse' },
  { id: 'fill',        label: '⬛ Fill',        title: 'Fill entire canvas' },
  { id: 'grad-linear', label: '↔ Lin.Grad',   title: 'Linear gradient drag start→end' },
  { id: 'grad-radial', label: '◎ Rad.Grad',   title: 'Radial gradient drag centre→edge' },
];

const MAX_HISTORY = 32;

// Canvas physical resolution — wide and tall enough for any ratio
const BASE_W = 1280;

export const DrawingStudio = () => {
  const layers      = useProjectStore((s) => s.layers);
  const updateLayer = useProjectStore((s) => s.updateLayer);
  const renderSettings   = useProjectStore((s) => s.renderSettings);
  const setRenderSettings = useProjectStore((s) => s.setRenderSettings);

  // Derive canvas dimensions from the shared aspect ratio
  const ar = ASPECT_RATIO_PRESETS.find((p) => p.id === renderSettings.aspectRatioId) ?? ASPECT_RATIO_PRESETS[0];
  const cW = BASE_W;
  const cH = Math.round(BASE_W * ar.h / ar.w);

  const canvasRef     = useRef<HTMLCanvasElement>(null);
  const isDownRef     = useRef(false);
  const lastRef       = useRef({ x: 0, y: 0 });
  const shapeStartRef = useRef({ x: 0, y: 0 });
  const scratchRef    = useRef<ImageData | null>(null);
  const historyRef    = useRef<ImageData[]>([]);
  const hIdxRef       = useRef(-1);

  const [tool,      setTool]      = useState<DrawTool>('brush');
  const [depthPct,  setDepthPct]  = useState(80);
  const [size,      setSize]      = useState(40);
  const [hardness,  setHardness]  = useState(70);
  const [strength,  setStrength]  = useState(60); // flow/strength for paint/erase/smudge
  const [targetId,  setTargetId]  = useState<string>('');

  useEffect(() => {
    if (!targetId && layers.length > 0) setTargetId(layers[0].id);
  }, [layers, targetId]);

  // ── history ────────────────────────────────────────────────────────────────
  const pushHistory = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    historyRef.current = historyRef.current.slice(0, hIdxRef.current + 1);
    historyRef.current.push(snap);
    if (historyRef.current.length > MAX_HISTORY) historyRef.current.shift();
    hIdxRef.current = historyRef.current.length - 1;
  }, []);

  // Re-init canvas when aspect ratio changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Resize preserving content (scale old data into new size)
    const oldCtx = canvas.getContext('2d')!;
    const prevData = oldCtx.getImageData(0, 0, canvas.width, canvas.height);
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width  = canvas.width;
    tempCanvas.height = canvas.height;
    tempCanvas.getContext('2d')!.putImageData(prevData, 0, 0);
    canvas.width  = cW;
    canvas.height = cH;
    const ctx = canvas.getContext('2d')!;
    // Black background first
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cW, cH);
    // Scale old content in
    if (prevData.width > 0 && prevData.height > 0) {
      ctx.drawImage(tempCanvas, 0, 0, cW, cH);
    }
    historyRef.current = [];
    hIdxRef.current = -1;
    pushHistory();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cW, cH]);

  // ── coordinate mapping ────────────────────────────────────────────────────
  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left)  / rect.width)  * cW,
      y: ((e.clientY - rect.top)   / rect.height) * cH,
    };
  };

  const depthV = Math.round((depthPct / 100) * 255);
  const depthGrey = () => `rgb(${depthV},${depthV},${depthV})`;
  // Use hardness 0–100 → inner radius fraction 0–0.95
  const innerFrac = () => Math.max(0, (hardness / 100) * 0.95);
  const flowAlpha = () => (strength / 100) * 0.45 + 0.05; // 0.05–0.50

  // ── core painting ─────────────────────────────────────────────────────────
  const makeGrad = (
    ctx: CanvasRenderingContext2D,
    x: number, y: number, r: number,
    v: number, // 0–255 gray level
    alpha = 1,
  ) => {
    const inner = r * innerFrac();
    const g = ctx.createRadialGradient(x, y, inner, x, y, r);
    g.addColorStop(0, `rgba(${v},${v},${v},${alpha})`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    return g;
  };

  const paintDot = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    overrideTool?: DrawTool,
  ) => {
    const activeTool = overrideTool ?? tool;
    const r = Math.max(1, size / 2);

    if (activeTool === 'smudge') {
      const dia = Math.round(r * 2);
      const px  = Math.round(x - r);
      const py  = Math.round(y - r);
      if (dia < 2) return;
      // Sample region, draw blurred copy via offscreen canvas
      const region = ctx.getImageData(Math.max(0, px), Math.max(0, py), dia, dia);
      const tmp = document.createElement('canvas');
      tmp.width = dia; tmp.height = dia;
      const tc = tmp.getContext('2d')!;
      tc.putImageData(region, 0, 0);
      // Use filter on the offscreen, drawImage back
      ctx.save();
      ctx.filter = `blur(${Math.max(2, Math.round(r / 3))}px)`;
      ctx.globalAlpha = flowAlpha();
      ctx.drawImage(tmp, px, py);
      ctx.restore();
      return;
    }

    if (activeTool === 'paint') {
      // Radial gradient with 'lighten' composite — only raises depth
      ctx.save();
      ctx.globalCompositeOperation = 'lighten';
      ctx.fillStyle = makeGrad(ctx, x, y, r, depthV, flowAlpha());
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

    if (activeTool === 'erase') {
      // Darken composite toward depth floor — never goes below selected depth
      const floorV = depthV; // depth slider sets the floor, not absolute black
      ctx.save();
      ctx.globalCompositeOperation = 'darken';
      ctx.fillStyle = makeGrad(ctx, x, y, r, floorV, flowAlpha());
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

    // Default brush — exact depth via radial gradient for soft edges
    ctx.save();
    ctx.fillStyle = makeGrad(ctx, x, y, r, depthV);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  const paintStroke = (
    ctx: CanvasRenderingContext2D,
    from: { x: number; y: number },
    to:   { x: number; y: number },
  ) => {
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const step = Math.max(1, size / 8);
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      paintDot(ctx, from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
    }
  };

  const drawShape = (
    ctx: CanvasRenderingContext2D,
    x1: number, y1: number,
    x2: number, y2: number,
  ) => {
    const col = depthGrey();

    if (tool === 'rect') {
      const lx = Math.min(x1, x2);
      const ly = Math.min(y1, y2);
      const rw = Math.abs(x2 - x1);
      const rh = Math.abs(y2 - y1);
      ctx.fillStyle = col;
      ctx.fillRect(lx, ly, Math.max(1, rw), Math.max(1, rh));
    } else if (tool === 'ellipse') {
      const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
      const rx = Math.max(1, Math.abs(x2 - x1) / 2);
      const ry = Math.max(1, Math.abs(y2 - y1) / 2);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    } else if (tool === 'grad-linear') {
      const grad = ctx.createLinearGradient(x1, y1, x2, y2);
      grad.addColorStop(0, col); grad.addColorStop(1, '#000');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, cW, cH);
    } else if (tool === 'grad-radial') {
      const r = Math.max(1, Math.hypot(x2 - x1, y2 - y1));
      const grad = ctx.createRadialGradient(x1, y1, 0, x1, y1, r);
      grad.addColorStop(0, col); grad.addColorStop(1, '#000');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, cW, cH);
    }
  };

  // ── pointer events ────────────────────────────────────────────────────────
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getPos(e);
    isDownRef.current = true;
    lastRef.current = pos;
    shapeStartRef.current = pos;
    const ctx = canvasRef.current!.getContext('2d')!;

    if (tool === 'fill') {
      pushHistory();
      ctx.fillStyle = depthGrey();
      ctx.fillRect(0, 0, cW, cH);
    } else if (['brush', 'paint', 'erase', 'smudge'].includes(tool)) {
      pushHistory();
      paintDot(ctx, pos.x, pos.y);
    } else {
      scratchRef.current = ctx.getImageData(0, 0, cW, cH);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDownRef.current) return;
    const pos = getPos(e);
    const ctx = canvasRef.current!.getContext('2d')!;

    if (['brush', 'paint', 'erase', 'smudge'].includes(tool)) {
      paintStroke(ctx, lastRef.current, pos);
    } else if (tool !== 'fill') {
      if (scratchRef.current) ctx.putImageData(scratchRef.current, 0, 0);
      drawShape(ctx, shapeStartRef.current.x, shapeStartRef.current.y, pos.x, pos.y);
    }
    lastRef.current = pos;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDownRef.current) return;
    isDownRef.current = false;
    const pos = getPos(e);
    const ctx = canvasRef.current!.getContext('2d')!;

    if (!['brush', 'paint', 'erase', 'smudge', 'fill'].includes(tool)) {
      if (scratchRef.current) ctx.putImageData(scratchRef.current, 0, 0);
      drawShape(ctx, shapeStartRef.current.x, shapeStartRef.current.y, pos.x, pos.y);
      scratchRef.current = null;
      pushHistory();
    }
  };

  const undo = () => {
    if (hIdxRef.current <= 0) return;
    hIdxRef.current--;
    const canvas = canvasRef.current!;
    canvas.getContext('2d')!.putImageData(historyRef.current[hIdxRef.current], 0, 0);
  };
  const redo = () => {
    if (hIdxRef.current >= historyRef.current.length - 1) return;
    hIdxRef.current++;
    canvasRef.current!.getContext('2d')!.putImageData(historyRef.current[hIdxRef.current], 0, 0);
  };
  const clear = () => {
    const ctx = canvasRef.current!.getContext('2d')!;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cW, cH);
    pushHistory();
  };
  const sendToLayer = () => {
    if (!targetId || !canvasRef.current) return;
    updateLayer(targetId, { depthImageUrl: canvasRef.current.toDataURL('image/png') });
  };

  const swatchBg = `rgb(${depthV},${depthV},${depthV})`;
  const swatchColor = depthPct > 50 ? '#111' : '#eee';

  const needsFlow = ['paint', 'erase', 'smudge'].includes(tool);
  const needsDepth = tool !== 'smudge'; // erase now also uses depth as floor

  return (
    <section className="panel studio-card" aria-labelledby="draw-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Depth Painter</p>
          <h2 id="draw-title">Draw depth map</h2>
        </div>
        <span className="badge">Canvas</span>
      </div>

      {/* Aspect ratio selector */}
      <label className="field compact-field">
        <span>Canvas ratio (shared with renderer &amp; composer)</span>
        <select
          value={renderSettings.aspectRatioId}
          onChange={(e) => setRenderSettings({ aspectRatioId: e.target.value })}
        >
          {ASPECT_RATIO_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>
      </label>

      {/* Tool palette */}
      <div className="draw-tools">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tool === t.id ? 'preset active' : 'preset'}
            title={t.title}
            onClick={() => setTool(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="draw-sliders">
        {tool !== 'fill' && tool !== 'grad-linear' && tool !== 'grad-radial' && (
          <>
            <label className="field compact-field">
              <span>Size — {size}px</span>
              <input type="range" min={2} max={300} value={size}
                onChange={(e) => setSize(Number(e.target.value))} />
            </label>
            <label className="field compact-field">
              <span>Hardness — {hardness}%{hardness < 30 ? ' (gradual)' : hardness > 80 ? ' (sharp)' : ''}</span>
              <input type="range" min={0} max={100} value={hardness}
                onChange={(e) => setHardness(Number(e.target.value))} />
            </label>
          </>
        )}

        {needsDepth && (
          <label className="field compact-field">
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {tool === 'erase' ? 'Erase floor' : 'Depth'} — {depthPct}%
              <span style={{
                display: 'inline-block', width: 18, height: 18, borderRadius: '50%',
                background: swatchBg, border: '1px solid rgba(255,255,255,0.4)',
                flexShrink: 0,
              }} />
            </span>
            <input type="range" min={0} max={100} value={depthPct}
              onChange={(e) => setDepthPct(Number(e.target.value))} />
          </label>
        )}

        {needsFlow && (
          <label className="field compact-field">
            <span>Strength — {strength}%</span>
            <input type="range" min={1} max={100} value={strength}
              onChange={(e) => setStrength(Number(e.target.value))} />
          </label>
        )}
      </div>

      {/* Depth swatch */}
      {needsDepth && (
        <div style={{
          background: swatchBg, color: swatchColor,
          border: '1px solid rgba(43,52,46,0.2)', borderRadius: 8,
          padding: '4px 12px', fontSize: '0.8rem', marginBottom: 8,
          display: 'inline-flex', alignItems: 'center', gap: 8,
        }}>
          Depth {depthPct}% · {depthV}/255
          {hardness < 30 ? ' · soft falloff' : hardness > 80 ? ' · hard edge' : ' · medium edge'}
        </div>
      )}

      {/* Canvas */}
      <div className="drawing-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={cW}
          height={cH}
          className="drawing-canvas"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        />
      </div>

      {/* Action row */}
      <div className="draw-actions">
        <button type="button" className="ghost-button" onClick={undo}>↩ Undo</button>
        <button type="button" className="ghost-button" onClick={redo}>↪ Redo</button>
        <button type="button" className="ghost-button" onClick={clear}>⬛ Clear</button>
      </div>

      {/* Send to layer */}
      <div className="field" style={{ marginTop: 12 }}>
        <span>Send depth map to layer</span>
        <div className="draw-send-row">
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)} style={{ flex: 1, minWidth: 0 }}>
            {layers.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
          <button type="button" className="secondary-button" onClick={sendToLayer}>
            → Apply
          </button>
        </div>
      </div>
    </section>
  );
};
