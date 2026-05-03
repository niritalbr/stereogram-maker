import { useId } from 'react';
import { useProjectStore } from '../../state/projectStore';
import type { PatternPreset } from '../../types/project';

const presets: PatternPreset[] = ['dots', 'stripes', 'noise', 'weave'];

export const PatternStudio = () => {
  const pattern = useProjectStore((state) => state.pattern);
  const patchPattern = useProjectStore((state) => state.patchPattern);
  const setPatternPreset = useProjectStore((state) => state.setPatternPreset);
  const fileInputId = useId();

  return (
    <section className="panel studio-card" aria-labelledby="pattern-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Pattern Studio</p>
          <h2 id="pattern-title">Pattern importer and maker</h2>
        </div>
        <span className="badge">Tile-safe</span>
      </div>

      <div className="preset-grid">
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            className={preset === pattern.preset ? 'preset active' : 'preset'}
            onClick={() => setPatternPreset(preset)}
          >
            {preset}
          </button>
        ))}
      </div>

      <label className="field">
        <span>Pattern tile size</span>
        <input
          type="range"
          min={48}
          max={256}
          step={4}
          value={pattern.tileSize}
          onChange={(event) => patchPattern({ tileSize: Number(event.target.value) })}
        />
        <strong>{pattern.tileSize}px</strong>
      </label>

      <label className="field">
        <span>Density</span>
        <input
          type="range"
          min={0.15}
          max={0.9}
          step={0.01}
          value={pattern.density}
          onChange={(event) => patchPattern({ density: Number(event.target.value) })}
        />
        <strong>{Math.round(pattern.density * 100)}%</strong>
      </label>

      <label className="field">
        <span>Contrast</span>
        <input
          type="range"
          min={0.15}
          max={1}
          step={0.01}
          value={pattern.contrast}
          onChange={(event) => patchPattern({ contrast: Number(event.target.value) })}
        />
        <strong>{Math.round(pattern.contrast * 100)}%</strong>
      </label>

      <div className="field">
        <span>Import repeating pattern</span>
        <input
          id={fileInputId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) {
              return;
            }
            patchPattern({ imageUrl: URL.createObjectURL(file) });
          }}
        />
        <small>Upload a seamless tile or use a procedural pattern above.</small>
      </div>
    </section>
  );
};