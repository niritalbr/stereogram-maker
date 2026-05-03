import { buildLayerDepthMaps } from '../depth/depthUtils';
import { composeDepthLayers } from '../stereogram/render/layerComposer';
import { renderStereoImage } from '../stereogram/render/autostereogram';
import type { DepthLayer, PatternSettings, RenderSettings } from '../../types/project';

export interface ExportPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  fileNameSuffix: string;
}

export const exportPresets: ExportPreset[] = [
  { id: 'web', label: 'Web share', width: 1600, height: 900, fileNameSuffix: 'web' },
  { id: 'print', label: 'Print proof', width: 2400, height: 1350, fileNameSuffix: 'print' },
  { id: 'wallpaper', label: 'Desktop wallpaper', width: 2560, height: 1440, fileNameSuffix: 'wallpaper' },
];

const toMimeType = (format: 'png' | 'webp') => (format === 'png' ? 'image/png' : 'image/webp');

export const buildExportBlob = async (
  layers: DepthLayer[],
  pattern: PatternSettings,
  renderSettings: RenderSettings,
  format: 'png' | 'webp',
) => {
  const builtLayers = await buildLayerDepthMaps(layers, renderSettings.width, renderSettings.height);
  const composed = composeDepthLayers(builtLayers, renderSettings.width, renderSettings.height);
  const rendered = await renderStereoImage(composed.values, pattern, renderSettings, renderSettings.outputMode);

  const canvas = document.createElement('canvas');
  canvas.width = renderSettings.width;
  canvas.height = renderSettings.height;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('2D canvas is unavailable in this browser.');
  }

  ctx.putImageData(rendered, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((nextBlob) => {
      if (!nextBlob) {
        reject(new Error('Export failed while encoding the rendered image.'));
        return;
      }
      resolve(nextBlob);
    }, toMimeType(format), format === 'webp' ? 0.96 : undefined);
  });

  return blob;
};