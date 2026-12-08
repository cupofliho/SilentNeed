import * as tf from "@tensorflow/tfjs";
import { IMAGENET_CLASSES } from "./imagenetClasses";
import type { SceneLabel } from "./accessibility";

const MODEL_URL = "/mobilenet/model.json";
const INPUT_SIZE = 224;
const TOP_K = 5;

let modelPromise: Promise<tf.LayersModel> | null = null;

function preprocess(image: HTMLImageElement): tf.Tensor3D {
  const resized = tf.image.resizeBilinear(
    tf.browser.fromPixels(image, 3),
    [INPUT_SIZE, INPUT_SIZE],
  );
  return resized.toFloat().div(127.5).sub(1);
}

function getModel(): Promise<tf.LayersModel> {
  if (!modelPromise) {
    // The model and its weights are served locally from /public/mobilenet.
    modelPromise = tf.loadLayersModel(MODEL_URL).catch((error) => {
      modelPromise = null;
      throw error;
    });
  }
  return modelPromise;
}

/**
 * Returns the top scene/object labels for an image. Returns an empty array if
 * the model cannot load or run; callers should treat that as low confidence,
 * not as "no accessibility issue".
 */
export async function classifyScene(
  image: HTMLImageElement,
): Promise<SceneLabel[]> {
  try {
    const model = await getModel();
    const values = Array.from(
      tf.tidy(() => {
        const input = preprocess(image).expandDims(0);
        const logits = model.predict(input) as tf.Tensor;
        return Array.from(logits.dataSync());
      }),
    );

    return values
      .map((probability, index) => ({ probability, index }))
      .sort((a, b) => b.probability - a.probability)
      .slice(0, TOP_K)
      .map(({ probability, index }) => ({
        label: IMAGENET_CLASSES[index] ?? `class ${index}`,
        probability,
      }));
  } catch (error) {
    console.warn("Scene classification unavailable; using image-quality checks only.", error);
    return [];
  }
}