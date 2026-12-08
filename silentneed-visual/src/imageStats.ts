import type { ImageStats } from "./accessibility";

/**
 * Compute cheap, browser-side image-quality cues from a downscaled canvas.
 * These are triage signals, not a full image-quality audit.
 */
export function computeImageStats(
  imageData: ImageData,
  originalWidth: number,
  originalHeight: number,
): ImageStats {
  const { data, width, height } = imageData;
  const pixelCount = width * height;

  const gray = new Float32Array(pixelCount);
  let lumaSum = 0;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const luma =
      0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    gray[p] = luma;
    lumaSum += luma;
  }

  const meanLuma = lumaSum / pixelCount;
  let lumaVariance = 0;
  for (let i = 0; i < pixelCount; i++) {
    const delta = gray[i] - meanLuma;
    lumaVariance += delta * delta;
  }
  const contrast = Math.sqrt(lumaVariance / pixelCount);

  // Laplacian variance on a 4-neighbour grid. A sharp image usually has a
  // much larger value than a blurry one; the absolute threshold is heuristic.
  let lapSum = 0;
  let lapCount = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap =
        4 * gray[i] -
        gray[i - 1] -
        gray[i + 1] -
        gray[i - width] -
        gray[i + width];
      lapSum += lap * lap;
      lapCount++;
    }
  }
  const blurScore = lapCount === 0 ? 0 : lapSum / lapCount;

  let saturationSum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    saturationSum += max === 0 ? 0 : (max - min) / max;
  }
  const saturation = saturationSum / (data.length / 4);

  let edgeCount = 0;
  let edgePixelCount = 0;
  const edgeThreshold = 40;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const gx = gray[i + 1] - gray[i - 1];
      const gy = gray[i + width] - gray[i - width];
      const gradient = Math.sqrt(gx * gx + gy * gy);
      if (gradient > edgeThreshold) edgeCount++;
      edgePixelCount++;
    }
  }
  const edgeDensity = edgePixelCount === 0 ? 0 : edgeCount / edgePixelCount;

  return {
    width: originalWidth,
    height: originalHeight,
    meanLuma,
    contrast,
    blurScore,
    saturation,
    edgeDensity,
  };
}