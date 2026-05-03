import type { DepthLayer } from '../../types/project';

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export interface BuiltLayerDepthMap {
  id: string;
  opacity: number;
  planeDepth: number;
  depthSpan: number;
  values: Float32Array;
  mask: Uint8Array;
}

export const loadImage = async (url: string) => {
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  await image.decode();
  return image;
};

export const imageToDepthMap = async (
  url: string,
  invert: boolean,
  bias: number,
  width: number,
  height: number,
  posX = 0,
  posY = 0,
  scaleW = 1,
  scaleH = 1,
) => {
  const image = await loadImage(url);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('2D canvas is unavailable in this browser.');
  }

  const dstX = posX * width;
  const dstY = posY * height;
  const dstW = Math.max(1, scaleW * width);
  const dstH = Math.max(1, scaleH * height);
  ctx.drawImage(image, dstX, dstY, dstW, dstH);
  const { data } = ctx.getImageData(0, 0, width, height);
  const output = new Float32Array(width * height);

  for (let index = 0; index < output.length; index += 1) {
    const pixel = index * 4;
    const red = data[pixel] / 255;
    const green = data[pixel + 1] / 255;
    const blue = data[pixel + 2] / 255;
    const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
    const warmBias = (red - blue) * 0.1;
    const depth = clamp01(luminance + warmBias + bias);
    output[index] = invert ? 1 - depth : depth;
  }

  return output;
};

export const imageToMask = async (
  url: string,
  width: number,
  height: number,
  posX = 0,
  posY = 0,
  scaleW = 1,
  scaleH = 1,
) => {
  const image = await loadImage(url);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('2D canvas is unavailable in this browser.');
  }

  const dstX = posX * width;
  const dstY = posY * height;
  const dstW = Math.max(1, scaleW * width);
  const dstH = Math.max(1, scaleH * height);
  ctx.drawImage(image, dstX, dstY, dstW, dstH);
  const { data } = ctx.getImageData(0, 0, width, height);
  const mask = new Uint8Array(width * height);

  for (let index = 0; index < mask.length; index += 1) {
    const pixel = index * 4;
    const alpha = data[pixel + 3] / 255;
    const red = data[pixel] / 255;
    const green = data[pixel + 1] / 255;
    const blue = data[pixel + 2] / 255;
    const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
    mask[index] = alpha > 0.04 && luminance > 0.02 ? 1 : 0;
  }

  return mask;
};

export const buildLayerDepthMaps = async (layers: DepthLayer[], width: number, height: number) => {
  const enabledLayers = layers.filter((layer) => layer.enabled && (layer.depthImageUrl ?? layer.sourceImageUrl));
  return Promise.all(
    enabledLayers.map(async (layer) => ({
      id: layer.id,
      opacity: layer.opacity,
      planeDepth: layer.planeDepth ?? 0.5,
      depthSpan: layer.depthSpan ?? 0.18,
      values: await imageToDepthMap(
        layer.depthImageUrl ?? layer.sourceImageUrl!,
        layer.invert,
        layer.depthBias,
        width,
        height,
        layer.posX ?? 0,
        layer.posY ?? 0,
        layer.scaleW ?? 1,
        layer.scaleH ?? 1,
      ),
      mask: await imageToMask(
        layer.depthImageUrl ?? layer.sourceImageUrl!,
        width,
        height,
        layer.posX ?? 0,
        layer.posY ?? 0,
        layer.scaleW ?? 1,
        layer.scaleH ?? 1,
      ),
    })),
  );
};