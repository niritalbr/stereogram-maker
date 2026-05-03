import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { idbStorage } from './idbStorage';
import type { DepthLayer, ModelImportDraft, PatternPreset, PatternSettings, RenderSettings, StudioMode } from '../types/project';
import { ASPECT_RATIO_PRESETS } from '../types/project';

interface ProjectState {
  mode: StudioMode;
  pattern: PatternSettings;
  layers: DepthLayer[];
  modelDraft?: ModelImportDraft;
  renderSettings: RenderSettings;
  setMode: (mode: StudioMode) => void;
  setPatternPreset: (preset: PatternPreset) => void;
  patchPattern: (patch: Partial<PatternSettings>) => void;
  updateLayer: (id: string, patch: Partial<DepthLayer>) => void;
  addLayer: () => void;
  removeLayer: (id: string) => void;
  setRenderSettings: (patch: Partial<RenderSettings>) => void;
  setModelDraft: (draft?: ModelImportDraft) => void;
}

const createLayer = (index: number): DepthLayer => ({
  id: `layer-${index}`,
  name: `Layer ${index}`,
  enabled: true,
  opacity: index === 1 ? 1 : 0.65,
  invert: false,
  depthBias: 0,
  planeDepth: Math.min(0.82, 0.22 + (index - 1) * 0.22),
  depthSpan: 0.18,
  posX: 0,
  posY: 0,
  scaleW: 1,
  scaleH: 1,
});

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
  mode: 'easy',
  pattern: {
    preset: 'dots',
    tileSize: 96,
    density: 0.58,
    contrast: 0.7,
  },
  layers: [createLayer(1), createLayer(2)],
  renderSettings: {
    width: 1280,
    height: 720,
    patternWidth: 140,
    maxDisparity: 28,
    outputMode: 'autostereogram',
    backgroundTone: 0.94,
    aspectRatioId: '16:9',
  },
  setMode: (mode) => set({ mode }),
  setPatternPreset: (preset) => set((state) => ({ pattern: { ...state.pattern, preset } })),
  patchPattern: (patch) => set((state) => ({ pattern: { ...state.pattern, ...patch } })),
  updateLayer: (id, patch) =>
    set((state) => ({
      layers: state.layers.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)),
    })),
  addLayer: () => {
    const nextIndex = get().layers.length + 1;
    if (nextIndex > 8) {
      return;
    }
    set((state) => ({ layers: [...state.layers, createLayer(nextIndex)] }));
  },
  removeLayer: (id) =>
    set((state) => ({
      layers: state.layers.length === 1 ? state.layers : state.layers.filter((layer) => layer.id !== id),
    })),
  setRenderSettings: (patch) => set((state) => {
    const next = { ...state.renderSettings, ...patch };
    // If aspectRatioId changed, recompute width/height keeping width fixed at 1280
    if (patch.aspectRatioId && patch.aspectRatioId !== state.renderSettings.aspectRatioId) {
      const ar = ASPECT_RATIO_PRESETS.find((p) => p.id === patch.aspectRatioId);
      if (ar) {
        next.width  = 1280;
        next.height = Math.round(1280 * ar.h / ar.w);
      }
    }
    return { renderSettings: next };
  }),
  setModelDraft: (draft) => set({ modelDraft: draft }),
    }),
    {
      name: 'stereogram-studio-v1',
      storage: idbStorage as never,
      partialize: (state) => ({
        mode: state.mode,
        pattern: state.pattern,
        layers: state.layers,
        renderSettings: state.renderSettings,
      }),
    },
  ),
);