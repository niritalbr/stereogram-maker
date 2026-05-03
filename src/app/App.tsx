import { useState } from 'react';
import { QuickStartWizard } from '../components/wizard/QuickStartWizard';
import { DepthStudio } from '../features/depth/DepthStudio';
import { ExportPanel } from '../features/export/ExportPanel';
import { ModelStudio } from '../features/model3d/ModelStudio';
import { PatternStudio } from '../features/pattern/PatternStudio';
import { SampleBrowser } from '../features/samples/SampleBrowser';
import { StereogramRenderer } from '../features/stereogram/StereogramRenderer';
import { useProjectStore } from '../state/projectStore';
import { DrawingStudio } from '../features/draw/DrawingStudio';
import { LayerComposer } from '../features/compose/LayerComposer';

type TabId = 'layers' | 'pattern' | 'arrange' | 'preview';

const TABS: { id: TabId; label: string; step: number }[] = [
  { id: 'layers',  label: 'Layers & Drawing', step: 1 },
  { id: 'pattern', label: 'Pattern',           step: 2 },
  { id: 'arrange', label: 'Arrange Depth',     step: 3 },
  { id: 'preview', label: 'Preview & Export',  step: 4 },
];

export const App = () => {
  const mode = useProjectStore((state) => state.mode);
  const [activeTab, setActiveTab] = useState<TabId>('layers');

  return (
    <main className="app-shell">
      <QuickStartWizard />

      <nav className="step-tabs" aria-label="Workflow steps">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`step-tab${activeTab === t.id ? ' active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            <span className="step-tab-num">{t.step}</span>
            {t.label}
          </button>
        ))}
      </nav>

      <div className="tab-content">
        {activeTab === 'layers' && (
          <div className="tab-pane tab-pane-layers">
            <div className="layers-sidebar">
              <DepthStudio />
              {mode === 'pro' ? <ModelStudio /> : null}
            </div>
            <div className="drawing-main">
              <DrawingStudio />
            </div>
          </div>
        )}

        {activeTab === 'pattern' && (
          <div className="tab-pane">
            <SampleBrowser />
            <PatternStudio />
          </div>
        )}

        {activeTab === 'arrange' && (
          <div className="tab-pane">
            <LayerComposer />
          </div>
        )}

        {activeTab === 'preview' && (
          <div className="tab-pane">
            <StereogramRenderer />
            <ExportPanel />
          </div>
        )}
      </div>
    </main>
  );
};