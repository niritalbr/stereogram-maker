import { useProjectStore } from '../../state/projectStore';

export const QuickStartWizard = () => {
  const mode = useProjectStore((state) => state.mode);
  const setMode = useProjectStore((state) => state.setMode);

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div>
        <p className="eyebrow">Stereogram Studio</p>
        <h1 id="hero-title">Professional stereograms without a server pipeline.</h1>
        <p className="hero-copy">
          Build a pattern, shape one or more depth layers, and preview a browser-generated stereogram in one workspace.
        </p>
      </div>

      <div className="hero-actions">
        <button type="button" className={mode === 'easy' ? 'mode-button active' : 'mode-button'} onClick={() => setMode('easy')}>
          Easy mode
        </button>
        <button type="button" className={mode === 'pro' ? 'mode-button active' : 'mode-button'} onClick={() => setMode('pro')}>
          Pro mode
        </button>
      </div>

      <div className="wizard-grid">
        <article className="wizard-card">
          <strong>1. Build pattern</strong>
          <p>Choose a seamless preset or upload your own repeating texture.</p>
        </article>
        <article className="wizard-card">
          <strong>2. Add depth</strong>
          <p>Use up to 8 layers from prepared depth maps or 2D images that the app converts on the client.</p>
        </article>
        <article className="wizard-card">
          <strong>3. Render and tune</strong>
          <p>Adjust disparity, pattern width, and output mode until the preview hits a comfortable fusion range.</p>
        </article>
      </div>
    </section>
  );
};