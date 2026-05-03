import { useEffect, useRef, useState } from 'react';
import { useProjectStore } from '../../state/projectStore';
import { buildLayerDepthMaps } from '../depth/depthUtils';
import { composeDepthLayers } from './render/layerComposer';
import { evaluateQuality } from './render/qualityAssistant';
import { renderStereoImage } from './render/autostereogram';
import { ASPECT_RATIO_PRESETS } from '../../types/project';

export const StereogramRenderer = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState('Load a source image or depth map to render a stereogram preview.');
  const [qualityNotes, setQualityNotes] = useState<string[]>([]);
  const [qualityScore, setQualityScore] = useState<number | null>(null);
  const pattern = useProjectStore((state) => state.pattern);
  const layers = useProjectStore((state) => state.layers);
  const renderSettings = useProjectStore((state) => state.renderSettings);
  const setRenderSettings = useProjectStore((state) => state.setRenderSettings);

  const ar = ASPECT_RATIO_PRESETS.find((p) => p.id === renderSettings.aspectRatioId) ?? ASPECT_RATIO_PRESETS[0];
  const aspectStyle = { aspectRatio: `${ar.w} / ${ar.h}` } as React.CSSProperties;

  useEffect(() => {
    let cancelled = false;

    const render = async () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setStatus('Canvas rendering is unavailable in this browser.');
        return;
      }

      const activeLayers = layers.filter((layer) => layer.enabled && (layer.depthImageUrl ?? layer.sourceImageUrl));
      if (activeLayers.length === 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setStatus('Add at least one active depth layer to generate a preview.');
        setQualityNotes([]);
        setQualityScore(null);
        return;
      }

      setStatus('Rendering stereogram preview...');

      try {
        const builtLayers = await buildLayerDepthMaps(layers, renderSettings.width, renderSettings.height);
        const composed = composeDepthLayers(builtLayers, renderSettings.width, renderSettings.height);
        const rendered = await renderStereoImage(
          composed.values,
          pattern,
          renderSettings,
          renderSettings.outputMode,
        );

        if (cancelled) {
          return;
        }

        canvas.width = renderSettings.width;
        canvas.height = renderSettings.height;
        ctx.putImageData(rendered, 0, 0);
        const metrics = evaluateQuality(composed.values, renderSettings);
        setQualityScore(metrics.comfortScore);
        setQualityNotes(metrics.notes);
        setStatus('Preview ready.');
      } catch (error) {
        if (cancelled) {
          return;
        }
        const message = error instanceof Error ? error.message : 'Rendering failed.';
        setStatus(message);
        setQualityNotes([]);
        setQualityScore(null);
      }
    };

    void render();

    return () => {
      cancelled = true;
    };
  }, [layers, pattern, renderSettings]);

  return (
    <section className="panel renderer-shell" aria-labelledby="renderer-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Render Studio</p>
          <h2 id="renderer-title">Multi-layer stereogram preview</h2>
        </div>
        {qualityScore !== null ? <span className="badge success">Comfort {qualityScore}</span> : null}
      </div>

      <div className="render-controls">
        <label className="field compact-field">
          <span>Output mode</span>
          <select
            value={renderSettings.outputMode}
            onChange={(event) => setRenderSettings({ outputMode: event.target.value as typeof renderSettings.outputMode })}
          >
            <option value="autostereogram">Autostereogram</option>
            <option value="anaglyph">Anaglyph</option>
            <option value="side-by-side">Side by side</option>
          </select>
        </label>

        <label className="field compact-field">
          <span>Pattern width</span>
          <input
            type="range"
            min={72}
            max={240}
            step={2}
            value={renderSettings.patternWidth}
            onChange={(event) => setRenderSettings({ patternWidth: Number(event.target.value) })}
          />
          <strong>{renderSettings.patternWidth}px</strong>
        </label>

        <label className="field compact-field">
          <span>Max disparity</span>
          <input
            type="range"
            min={8}
            max={48}
            step={1}
            value={renderSettings.maxDisparity}
            onChange={(event) => setRenderSettings({ maxDisparity: Number(event.target.value) })}
          />
          <strong>{renderSettings.maxDisparity}px</strong>
        </label>
      </div>

      <div className="render-frame">
        <canvas ref={canvasRef} className="preview-canvas" style={aspectStyle} />
      </div>

      <div className="quality-panel">
        <p className="status-line">{status}</p>
        {qualityNotes.map((note) => (
          <p key={note} className="quality-note">
            {note}
          </p>
        ))}
      </div>
    </section>
  );
};