export interface ComposedLayerMap {
  values: Float32Array;
  width: number;
  height: number;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export const composeDepthLayers = (
  layers: Array<{
    values: Float32Array;
    mask: Uint8Array;
    opacity: number;
    planeDepth: number;
    depthSpan: number;
  }>,
  width: number,
  height: number,
): ComposedLayerMap => {
  const output = new Float32Array(width * height);

  if (layers.length === 0) {
    return { values: output, width, height };
  }

  for (let index = 0; index < output.length; index += 1) {
    let bestDepth = 0;
    let hasPixel = false;

    for (const layer of layers) {
      if (!layer.mask[index]) {
        continue;
      }

      const centered = (layer.values[index] - 0.5) * 2;
      const relief = centered * layer.depthSpan * layer.opacity;
      const mappedDepth = clamp01(layer.planeDepth + relief);

      if (!hasPixel || mappedDepth > bestDepth) {
        bestDepth = mappedDepth;
        hasPixel = true;
      }
    }

    output[index] = hasPixel ? bestDepth : 0;
  }

  return { values: output, width, height };
};