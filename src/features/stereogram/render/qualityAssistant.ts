import { analyzePatternFit } from '../../pattern/patternEngine';
import type { QualityMetrics, RenderSettings } from '../../../types/project';

export const evaluateQuality = (depthMap: Float32Array, settings: RenderSettings): QualityMetrics => {
  let minDepth = 1;
  let maxDepth = 0;

  for (const value of depthMap) {
    minDepth = Math.min(minDepth, value);
    maxDepth = Math.max(maxDepth, value);
  }

  const depthSpan = maxDepth - minDepth;
  const patternFit = analyzePatternFit(settings.patternWidth, settings.maxDisparity);
  const comfortScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(100 - settings.maxDisparity * 1.2 + settings.patternWidth * 0.18 + depthSpan * 28 - (patternFit === 'poor' ? 18 : 0)),
    ),
  );

  const notes: string[] = [];
  if (depthSpan < 0.16) {
    notes.push('Depth range is shallow. Increase layer bias or import a stronger depth source.');
  }
  if (patternFit === 'poor') {
    notes.push('Pattern width is too narrow for the current disparity range. Increase pattern width for easier viewing.');
  }
  if (settings.maxDisparity > 34) {
    notes.push('High disparity can make the stereogram harder to fuse on typical displays.');
  }
  if (notes.length === 0) {
    notes.push('Current settings are in a stable range for a first-pass stereogram.');
  }

  return {
    comfortScore,
    depthSpan,
    patternFit,
    notes,
  };
};