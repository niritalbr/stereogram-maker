export type StudioMode = 'easy' | 'pro';

export type PatternPreset = 'dots' | 'stripes' | 'noise' | 'weave';

export interface PatternSettings {
  preset: PatternPreset;
  tileSize: number;
  density: number;
  contrast: number;
  imageUrl?: string;
}

export interface DepthLayer {
  id: string;
  name: string;
  enabled: boolean;
  opacity: number;
  invert: boolean;
  depthBias: number;
  planeDepth?: number;
  depthSpan?: number;
  sourceImageUrl?: string;
  depthImageUrl?: string;
  posX?: number;
  posY?: number;
  scaleW?: number;
  scaleH?: number;
}

export type StereoOutputMode = 'autostereogram' | 'anaglyph' | 'side-by-side';

export interface AspectRatioPreset {
  id: string;
  label: string;
  w: number;
  h: number;
}

export const ASPECT_RATIO_PRESETS: AspectRatioPreset[] = [
  { id: '16:9',  label: '16:9 — Widescreen', w: 16, h: 9  },
  { id: '4:3',   label: '4:3 — Classic',     w: 4,  h: 3  },
  { id: '1:1',   label: '1:1 — Square',      w: 1,  h: 1  },
  { id: '3:2',   label: '3:2 — Photo',       w: 3,  h: 2  },
  { id: '21:9',  label: '21:9 — Ultrawide',  w: 21, h: 9  },
  { id: '3:4',   label: '3:4 — Portrait',    w: 3,  h: 4  },
];

export interface RenderSettings {
  width: number;
  height: number;
  patternWidth: number;
  maxDisparity: number;
  outputMode: StereoOutputMode;
  backgroundTone: number;
  aspectRatioId: string;
}

export interface ModelImportDraft {
  fileName: string;
  fileSize: number;
  mimeType: string;
  bundleCount?: number;
}

export interface QualityMetrics {
  comfortScore: number;
  depthSpan: number;
  patternFit: 'good' | 'caution' | 'poor';
  notes: string[];
}
