import { createProceduralPattern } from '../../pattern/patternEngine';
import type { PatternSettings, RenderSettings, StereoOutputMode } from '../../../types/project';

const clampByte = (value: number) => Math.min(255, Math.max(0, Math.round(value)));

const createPatternCanvas = async (pattern: PatternSettings, width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('2D canvas is unavailable in this browser.');
  }

  if (pattern.imageUrl) {
    const image = new Image();
    image.decoding = 'async';
    image.src = pattern.imageUrl;
    await image.decode();
    const repeating = ctx.createPattern(image, 'repeat');
    if (repeating) {
      ctx.fillStyle = repeating;
      ctx.fillRect(0, 0, width, height);
      return canvas;
    }
  }

  createProceduralPattern(ctx, width, height, pattern);
  return canvas;
};

const createDepthPreview = (depthMap: Float32Array, width: number, height: number) => {
  const image = new ImageData(width, height);
  for (let index = 0; index < depthMap.length; index += 1) {
    const tone = clampByte(depthMap[index] * 255);
    const pixel = index * 4;
    image.data[pixel] = tone;
    image.data[pixel + 1] = tone;
    image.data[pixel + 2] = tone;
    image.data[pixel + 3] = 255;
  }
  return image;
};

const writeSideBySide = (target: ImageData, depthPreview: ImageData, pattern: ImageData) => {
  const width = target.width;
  const height = target.height;
  const halfWidth = Math.floor(width / 2);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < halfWidth; x += 1) {
      const leftPixel = (y * width + x) * 4;
      const depthPixel = (y * depthPreview.width + x) * 4;
      target.data[leftPixel] = depthPreview.data[depthPixel];
      target.data[leftPixel + 1] = depthPreview.data[depthPixel + 1];
      target.data[leftPixel + 2] = depthPreview.data[depthPixel + 2];
      target.data[leftPixel + 3] = 255;

      const rightPixel = (y * width + x + halfWidth) * 4;
      const patternPixel = (y * pattern.width + x) * 4;
      target.data[rightPixel] = pattern.data[patternPixel];
      target.data[rightPixel + 1] = pattern.data[patternPixel + 1];
      target.data[rightPixel + 2] = pattern.data[patternPixel + 2];
      target.data[rightPixel + 3] = 255;
    }
  }
};

const writeAnaglyph = (target: ImageData, base: ImageData, depthMap: Float32Array, settings: RenderSettings) => {
  const { width, height, maxDisparity } = settings;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const depth = depthMap[y * width + x];
      const disparity = Math.round(depth * maxDisparity);
      const leftX = Math.max(0, x - disparity);
      const rightX = Math.min(width - 1, x + disparity);
      const targetPixel = (y * width + x) * 4;
      const leftPixel = (y * width + leftX) * 4;
      const rightPixel = (y * width + rightX) * 4;
      target.data[targetPixel] = base.data[leftPixel];
      target.data[targetPixel + 1] = base.data[rightPixel + 1];
      target.data[targetPixel + 2] = base.data[rightPixel + 2];
      target.data[targetPixel + 3] = 255;
    }
  }
};

const writeAutostereogram = (target: ImageData, pattern: ImageData, depthMap: Float32Array, settings: RenderSettings) => {
  const { width, height, maxDisparity, patternWidth, backgroundTone } = settings;
  const background = clampByte(backgroundTone * 255);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const targetPixel = (y * width + x) * 4;
      if (x < patternWidth) {
        const patternPixel = (y * pattern.width + x) * 4;
        target.data[targetPixel] = pattern.data[patternPixel];
        target.data[targetPixel + 1] = pattern.data[patternPixel + 1];
        target.data[targetPixel + 2] = pattern.data[patternPixel + 2];
        target.data[targetPixel + 3] = 255;
        continue;
      }

      const depth = depthMap[y * width + x];
      const disparity = Math.round(depth * maxDisparity);
      const sourceX = x - patternWidth + disparity;

      if (sourceX >= 0) {
        const sourcePixel = (y * width + sourceX) * 4;
        target.data[targetPixel] = target.data[sourcePixel];
        target.data[targetPixel + 1] = target.data[sourcePixel + 1];
        target.data[targetPixel + 2] = target.data[sourcePixel + 2];
      } else {
        target.data[targetPixel] = background;
        target.data[targetPixel + 1] = background;
        target.data[targetPixel + 2] = background;
      }

      target.data[targetPixel + 3] = 255;
    }
  }
};

export const renderStereoImage = async (
  depthMap: Float32Array,
  patternSettings: PatternSettings,
  settings: RenderSettings,
  outputMode: StereoOutputMode,
) => {
  const patternCanvas = await createPatternCanvas(patternSettings, settings.width, settings.height);
  const patternCtx = patternCanvas.getContext('2d');

  if (!patternCtx) {
    throw new Error('Pattern canvas context is unavailable.');
  }

  const patternImage = patternCtx.getImageData(0, 0, settings.width, settings.height);
  const target = new ImageData(settings.width, settings.height);

  if (outputMode === 'side-by-side') {
    writeSideBySide(target, createDepthPreview(depthMap, settings.width, settings.height), patternImage);
    return target;
  }

  if (outputMode === 'anaglyph') {
    writeAnaglyph(target, patternImage, depthMap, settings);
    return target;
  }

  writeAutostereogram(target, patternImage, depthMap, settings);
  return target;
};