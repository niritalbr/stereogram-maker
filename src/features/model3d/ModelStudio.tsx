import { useMemo, useState } from 'react';
import { useProjectStore } from '../../state/projectStore';
import { renderDepthFromModelBundle } from './depthFromModel';

export const ModelStudio = () => {
  const layers = useProjectStore((state) => state.layers);
  const renderSettings = useProjectStore((state) => state.renderSettings);
  const modelDraft = useProjectStore((state) => state.modelDraft);
  const setModelDraft = useProjectStore((state) => state.setModelDraft);
  const updateLayer = useProjectStore((state) => state.updateLayer);
  const [bundleFiles, setBundleFiles] = useState<File[]>([]);
  const [mainFileName, setMainFileName] = useState('');
  const [targetLayerId, setTargetLayerId] = useState('layer-1');
  const [azimuth, setAzimuth] = useState(34);
  const [elevation, setElevation] = useState(18);
  const [framing, setFraming] = useState(1.9);
  const [previewImageUrl, setPreviewImageUrl] = useState<string>();
  const [depthImageUrl, setDepthImageUrl] = useState<string>();
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const sortedLayers = useMemo(() => layers.map((layer) => ({ id: layer.id, name: layer.name })), [layers]);
  const bundleMainCandidates = useMemo(
    () => bundleFiles.filter((file) => /\.(glb|gltf)$/i.test(file.name)),
    [bundleFiles],
  );

  return (
    <section className="panel studio-card" aria-labelledby="model-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">3D Studio</p>
          <h2 id="model-title">GLB and GLTF importer</h2>
        </div>
        <span className="badge success">Depth active</span>
      </div>

      <label className="field">
        <span>Import 3D bundle</span>
        <input
          type="file"
          multiple
          accept=".glb,.gltf,.bin,image/png,image/jpeg,image/webp,model/gltf-binary,model/gltf+json"
          onChange={(event) => {
            const nextFiles = Array.from(event.target.files ?? []);
            const mainCandidates = nextFiles.filter((file) => /\.(glb|gltf)$/i.test(file.name));
            const mainFile = mainCandidates[0];

            if (!mainFile) {
              setBundleFiles([]);
              setMainFileName('');
              setModelDraft(undefined);
              setErrorMessage('Choose at least one .glb or .gltf file. Include .bin and textures too when your .gltf depends on them.');
              return;
            }

            setErrorMessage(undefined);
            setBundleFiles(nextFiles);
            setMainFileName(mainFile.name);
            setModelDraft({
              fileName: mainFile.name,
              fileSize: mainFile.size,
              mimeType: mainFile.type || 'application/octet-stream',
              bundleCount: nextFiles.length,
            });
          }}
        />
        <small>For .gltf files, select the .gltf plus every referenced .bin and texture in the same upload.</small>
      </label>

      {bundleMainCandidates.length > 1 ? (
        <label className="field">
          <span>Main scene file</span>
          <select value={mainFileName} onChange={(event) => setMainFileName(event.target.value)}>
            {bundleMainCandidates.map((file) => (
              <option key={file.name} value={file.name}>
                {file.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <label className="field compact-field">
        <span>Target depth layer</span>
        <select value={targetLayerId} onChange={(event) => setTargetLayerId(event.target.value)}>
          {sortedLayers.map((layer) => (
            <option key={layer.id} value={layer.id}>
              {layer.name}
            </option>
          ))}
        </select>
      </label>

      <div className="field-grid-3">
        <label className="field compact-field">
          <span>Azimuth</span>
          <input type="range" min={-180} max={180} step={1} value={azimuth} onChange={(event) => setAzimuth(Number(event.target.value))} />
          <strong>{azimuth}deg</strong>
        </label>
        <label className="field compact-field">
          <span>Elevation</span>
          <input type="range" min={-65} max={65} step={1} value={elevation} onChange={(event) => setElevation(Number(event.target.value))} />
          <strong>{elevation}deg</strong>
        </label>
        <label className="field compact-field">
          <span>Framing</span>
          <input type="range" min={1.2} max={3.2} step={0.05} value={framing} onChange={(event) => setFraming(Number(event.target.value))} />
          <strong>{framing.toFixed(2)}x</strong>
        </label>
      </div>

      <button
        type="button"
        className="secondary-button"
        disabled={bundleFiles.length === 0 || isGenerating}
        onClick={async () => {
          const mainFile = bundleFiles.find((file) => file.name === mainFileName) ?? bundleFiles.find((file) => /\.(glb|gltf)$/i.test(file.name));
          if (!mainFile) {
            setErrorMessage('No main GLB or GLTF file is selected.');
            return;
          }

          setIsGenerating(true);
          setErrorMessage(undefined);

          try {
            const result = await renderDepthFromModelBundle(bundleFiles, mainFile, {
              width: renderSettings.width,
              height: renderSettings.height,
              azimuth,
              elevation,
              framing,
            });

            setPreviewImageUrl((current) => {
              if (current) {
                URL.revokeObjectURL(current);
              }
              return undefined;
            });
            setDepthImageUrl((current) => {
              if (current) {
                URL.revokeObjectURL(current);
              }
              return undefined;
            });

            setPreviewImageUrl(result.previewImageUrl);
            setDepthImageUrl(result.depthImageUrl);
            updateLayer(targetLayerId, {
              name: `3D ${mainFile.name.replace(/\.(glb|gltf)$/i, '')}`,
              enabled: true,
              sourceImageUrl: result.previewImageUrl,
              depthImageUrl: result.depthImageUrl,
            });
          } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : 'Model depth rendering failed.');
          } finally {
            setIsGenerating(false);
          }
        }}
      >
        {isGenerating ? 'Generating depth...' : 'Generate depth map'}
      </button>

      {errorMessage ? <p className="error-copy">{errorMessage}</p> : null}

      {modelDraft ? (
        <div className="model-summary">
          <strong>{modelDraft.fileName}</strong>
          <span>{(modelDraft.fileSize / 1024 / 1024).toFixed(2)} MB</span>
          <span>{modelDraft.mimeType}</span>
          <span>{modelDraft.bundleCount ?? 1} files in bundle</span>
        </div>
      ) : (
        <div className="empty-state compact-empty">
          <p>No 3D model imported yet.</p>
        </div>
      )}

      {previewImageUrl && depthImageUrl ? (
        <div className="model-preview-grid">
          <figure className="model-preview-card">
            <img src={previewImageUrl} alt="Rendered 3D model preview" />
            <figcaption>Scene preview</figcaption>
          </figure>
          <figure className="model-preview-card">
            <img src={depthImageUrl} alt="Generated depth map from imported 3D model" />
            <figcaption>Depth map applied to the selected layer</figcaption>
          </figure>
        </div>
      ) : null}
    </section>
  );
};