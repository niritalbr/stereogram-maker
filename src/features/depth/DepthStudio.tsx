import { useState } from 'react';
import { inferDepthMap } from './inferDepth';
import { useProjectStore } from '../../state/projectStore';

const LayerInferButton = ({ layerId, sourceImageUrl }: { layerId: string; sourceImageUrl?: string }) => {
  const updateLayer = useProjectStore((state) => state.updateLayer);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  const run = async () => {
    if (!sourceImageUrl) return;
    setStatus('loading');
    setError('');
    try {
      const depthUrl = await inferDepthMap(sourceImageUrl);
      updateLayer(layerId, { depthImageUrl: depthUrl });
      setStatus('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inference failed');
      setStatus('error');
    }
  };

  if (!sourceImageUrl) return null;
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" className="secondary-button" onClick={run} disabled={status === 'loading'}>
        {status === 'loading' ? 'Inferring depth…' : 'Generate depth from photo (AI)'}
      </button>
      {status === 'done' && <p className="status-line" style={{ marginTop: 6 }}>Depth map generated ✓</p>}
      {status === 'error' && <p className="error-copy">{error}</p>}
      {status === 'loading' && (
        <p className="status-line" style={{ marginTop: 6 }}>
          First run downloads ~50 MB model — please wait…
        </p>
      )}
    </div>
  );
};

export const DepthStudio = () => {
  const layers = useProjectStore((state) => state.layers);
  const addLayer = useProjectStore((state) => state.addLayer);
  const removeLayer = useProjectStore((state) => state.removeLayer);
  const updateLayer = useProjectStore((state) => state.updateLayer);

  return (
    <section className="panel studio-card" aria-labelledby="depth-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Depth Studio</p>
          <h2 id="depth-title">Image-based depth layers</h2>
        </div>
        <button className="secondary-button" type="button" onClick={addLayer} disabled={layers.length >= 8}>
          Add layer
        </button>
      </div>

      <div className="layer-list">
        {layers.map((layer, index) => (
          <article key={layer.id} className="layer-card">
            <div className="layer-head">
              <strong>{layer.name}</strong>
              <div className="inline-actions">
                <label className="toggle-inline">
                  <input
                    type="checkbox"
                    checked={layer.enabled}
                    onChange={(event) => updateLayer(layer.id, { enabled: event.target.checked })}
                  />
                  Enabled
                </label>
                <button type="button" className="ghost-button" onClick={() => removeLayer(layer.id)} disabled={layers.length === 1}>
                  Remove
                </button>
              </div>
            </div>

            <label className="field">
              <span>Layer name</span>
              <input value={layer.name} onChange={(event) => updateLayer(layer.id, { name: event.target.value })} />
            </label>

            <label className="field">
              <span>Use uploaded 2D image</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) {
                    return;
                  }
                  updateLayer(layer.id, { sourceImageUrl: URL.createObjectURL(file) });
                }}
              />
              <small>Current source: {layer.sourceImageUrl ? 'Loaded' : `Not loaded for ${index + 1}`}</small>
            </label>

            <LayerInferButton layerId={layer.id} sourceImageUrl={layer.sourceImageUrl} />

            <label className="field">
              <span>Or import a prepared depth map</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) {
                    return;
                  }
                  updateLayer(layer.id, { depthImageUrl: URL.createObjectURL(file) });
                }}
              />
            </label>

            <label className="field compact-field">
              <span>Relief strength</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={layer.opacity}
                onChange={(event) => updateLayer(layer.id, { opacity: Number(event.target.value) })}
              />
              <strong>{Math.round(layer.opacity * 100)}%</strong>
            </label>

            <label className="field compact-field">
              <span>Focus plane</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={layer.planeDepth ?? 0.5}
                onChange={(event) => updateLayer(layer.id, { planeDepth: Number(event.target.value) })}
              />
              <strong>{Math.round((layer.planeDepth ?? 0.5) * 100)}%</strong>
            </label>

            <label className="field compact-field">
              <span>Depth span around plane</span>
              <input
                type="range"
                min={0.02}
                max={0.45}
                step={0.01}
                value={layer.depthSpan ?? 0.18}
                onChange={(event) => updateLayer(layer.id, { depthSpan: Number(event.target.value) })}
              />
              <strong>{(layer.depthSpan ?? 0.18).toFixed(2)}</strong>
            </label>

            <label className="field compact-field">
              <span>Depth bias</span>
              <input
                type="range"
                min={-0.45}
                max={0.45}
                step={0.01}
                value={layer.depthBias}
                onChange={(event) => updateLayer(layer.id, { depthBias: Number(event.target.value) })}
              />
              <strong>{layer.depthBias.toFixed(2)}</strong>
            </label>

            <label className="toggle-inline">
              <input
                type="checkbox"
                checked={layer.invert}
                onChange={(event) => updateLayer(layer.id, { invert: event.target.checked })}
              />
              Invert layer depth
            </label>

            <small>
              Each layer now lives on its own focus plane. Use different plane values to place one image shallower
              and another deeper instead of blending them together.
            </small>
          </article>
        ))}
      </div>
    </section>
  );
};