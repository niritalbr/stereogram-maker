import type { PatternSettings } from '../../types/project';

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const noise = (seed: number) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

export const createProceduralPattern = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pattern: PatternSettings,
) => {
  const image = ctx.createImageData(width, height);
  const { tileSize, density, contrast, preset } = pattern;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const tileX = x % tileSize;
      const tileY = y % tileSize;
      const centerX = tileSize / 2;
      const centerY = tileSize / 2;
      const normalizedContrast = clamp01(contrast);
      let tone = 230;

      if (preset === 'dots') {
        const distance = Math.hypot(tileX - centerX, tileY - centerY) / (tileSize / 2);
        tone = distance < density ? 42 + distance * 120 : 245;
      }

      if (preset === 'stripes') {
        const stripe = Math.sin((tileX / tileSize) * Math.PI * 6);
        tone = stripe > 1 - density * 2 ? 36 : 242;
      }

      if (preset === 'noise') {
        tone = 70 + noise(x * 17 + y * 23) * 170;
      }

      if (preset === 'weave') {
        const horizontal = Math.sin((tileX / tileSize) * Math.PI * 4);
        const vertical = Math.cos((tileY / tileSize) * Math.PI * 4);
        tone = 120 + (horizontal + vertical) * 52;
      }

      const finalTone = Math.round(255 * (1 - normalizedContrast) + tone * normalizedContrast);
      image.data[index] = finalTone;
      image.data[index + 1] = finalTone;
      image.data[index + 2] = finalTone;
      image.data[index + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);
};

export const analyzePatternFit = (patternWidth: number, maxDisparity: number) => {
  if (patternWidth >= maxDisparity * 3) {
    return 'good';
  }
  if (patternWidth >= maxDisparity * 2) {
    return 'caution';
  }
  return 'poor';
};