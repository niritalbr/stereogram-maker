/**
 * Browser-side monocular depth estimation using Depth-Anything via
 * @huggingface/transformers (runs in a Web Worker to keep UI responsive).
 */

import type { DepthEstimationOutput, RawImage as RawImageType } from '@huggingface/transformers';

const MODEL_ID = 'onnx-community/depth-anything-v2-small';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let estimatorPromise: Promise<any> | null = null;

async function getEstimator() {
  if (!estimatorPromise) {
    estimatorPromise = (async () => {
      const { pipeline } = await import('@huggingface/transformers');
      try {
        return await pipeline('depth-estimation', MODEL_ID, {
          device: 'webgpu',
          dtype: 'fp16',
        } as object);
      } catch {
        return await pipeline('depth-estimation', MODEL_ID, { dtype: 'q8' } as object);
      }
    })();
  }
  return estimatorPromise;
}

/** Run depth estimation on the given image URL or File and return a data URL of the depth map. */
export async function inferDepthMap(source: string | File): Promise<string> {
  const { RawImage } = await import('@huggingface/transformers');
  const estimator = await getEstimator();

  let img: RawImageType;
  if (typeof source === 'string') {
    img = await RawImage.fromURL(source);
  } else {
    const objectUrl = URL.createObjectURL(source);
    try {
      img = await RawImage.fromURL(objectUrl);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const result = (await estimator(img)) as DepthEstimationOutput;
  const depthImage = result.depth as RawImageType;

  // Convert to a greyscale PNG data URL via a small canvas
  const canvas = document.createElement('canvas');
  canvas.width = depthImage.width;
  canvas.height = depthImage.height;
  const ctx = canvas.getContext('2d')!;
  const imageData = ctx.createImageData(depthImage.width, depthImage.height);
  const raw = depthImage.data as Uint8Array | Float32Array;

  // Normalise to 0-255 greyscale
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] < min) min = raw[i];
    if (raw[i] > max) max = raw[i];
  }
  const range = max - min || 1;

  for (let i = 0; i < raw.length; i++) {
    const v = Math.round(((raw[i] - min) / range) * 255);
    imageData.data[i * 4 + 0] = v;
    imageData.data[i * 4 + 1] = v;
    imageData.data[i * 4 + 2] = v;
    imageData.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}
