import { useMemo, useState } from 'react';
import { useProjectStore } from '../../state/projectStore';
import { buildExportBlob, exportPresets } from './exporters';

export const ExportPanel = () => {
  const layers = useProjectStore((state) => state.layers);
  const pattern = useProjectStore((state) => state.pattern);
  const renderSettings = useProjectStore((state) => state.renderSettings);
  const [presetId, setPresetId] = useState(exportPresets[0].id);
  const [format, setFormat] = useState<'png' | 'webp'>('png');
  const [isExporting, setIsExporting] = useState(false);
  const [message, setMessage] = useState('');

  const selectedPreset = useMemo(
    () => exportPresets.find((preset) => preset.id === presetId) ?? exportPresets[0],
    [presetId],
  );

  return (
    <section className="panel studio-card" aria-labelledby="export-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Export</p>
          <h2 id="export-title">Download production output</h2>
        </div>
        <span className="badge">Client-side</span>
      </div>

      <label className="field compact-field">
        <span>Preset</span>
        <select value={presetId} onChange={(event) => setPresetId(event.target.value)}>
          {exportPresets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label} · {preset.width} x {preset.height}
            </option>
          ))}
        </select>
      </label>

      <label className="field compact-field">
        <span>Format</span>
        <select value={format} onChange={(event) => setFormat(event.target.value as 'png' | 'webp')}>
          <option value="png">PNG</option>
          <option value="webp">WebP</option>
        </select>
      </label>

      <button
        type="button"
        className="secondary-button"
        disabled={isExporting}
        onClick={async () => {
          setIsExporting(true);
          setMessage('');

          try {
            const blob = await buildExportBlob(layers, pattern, {
              ...renderSettings,
              width: selectedPreset.width,
              height: selectedPreset.height,
            }, format);
            const downloadUrl = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = downloadUrl;
            anchor.download = `stereogram-${selectedPreset.fileNameSuffix}.${format}`;
            anchor.click();
            URL.revokeObjectURL(downloadUrl);
            setMessage(`Exported ${selectedPreset.label} as ${format.toUpperCase()}.`);
          } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Export failed.');
          } finally {
            setIsExporting(false);
          }
        }}
      >
        {isExporting ? 'Exporting...' : 'Export stereogram'}
      </button>

      <p className="status-line">Uses the active layers, pattern, output mode, and disparity settings from the renderer.</p>
      {message ? <p className="quality-note">{message}</p> : null}
    </section>
  );
};