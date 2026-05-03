import { useEffect, useState } from 'react';
import { useProjectStore } from '../../state/projectStore';

interface SampleEntry {
  id: string;
  license: string;
  source: string;
  pattern: string;
  layer: string;
}

const withBaseUrl = (path: string) => {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  const base = import.meta.env.BASE_URL;
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${cleanBase}${cleanPath}`;
};

export const SampleBrowser = () => {
  const [samples, setSamples] = useState<SampleEntry[]>([]);
  const [loaded, setLoaded] = useState<string | null>(null);
  const patchPattern = useProjectStore((state) => state.patchPattern);
  const updateLayer = useProjectStore((state) => state.updateLayer);
  const layers = useProjectStore((state) => state.layers);

  useEffect(() => {
    fetch(withBaseUrl('test-assets/manifests/cc0-sample-pack.json'))
      .then((r) => r.json())
      .then((data: SampleEntry[]) => setSamples(data))
      .catch(() => {/* offline or not available */});
  }, []);

  if (samples.length === 0) return null;

  const loadSample = (sample: SampleEntry) => {
    // Load the diffuse texture as the pattern image
    patchPattern({ imageUrl: withBaseUrl(sample.pattern) });
    // Load the displacement map into layer 1
    const firstLayerId = layers[0]?.id;
    if (firstLayerId) {
      updateLayer(firstLayerId, { depthImageUrl: withBaseUrl(sample.layer) });
    }
    setLoaded(sample.id);
  };

  return (
    <section className="panel studio-card" aria-labelledby="samples-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Sample Browser</p>
          <h2 id="samples-title">CC0 test assets</h2>
        </div>
        <span className="badge">{samples.length} pairs</span>
      </div>

      <div className="sample-grid">
        {samples.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`sample-thumb${loaded === s.id ? ' sample-thumb--active' : ''}`}
            onClick={() => loadSample(s)}
            title={`Load ${s.id.replace(/_/g, ' ')} — CC0`}
          >
            <img src={withBaseUrl(s.pattern)} alt={s.id.replace(/_/g, ' ')} loading="lazy" />
            <span className="sample-label">{s.id.replace(/_/g, ' ')}</span>
          </button>
        ))}
      </div>

      {loaded && (
        <p className="status-line" style={{ marginTop: 10 }}>
          Loaded <strong>{loaded.replace(/_/g, ' ')}</strong> into pattern + layer 1 ✓
        </p>
      )}
    </section>
  );
};
