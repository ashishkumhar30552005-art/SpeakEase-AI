// One shared MediaPipe HandLandmarker (up to 2 hands) used by the Gestures page and the video call.
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let promise = null;

export function getLandmarker() {
  if (!promise) {
    promise = (async () => {
      const fileset = await FilesetResolver.forVisionTasks(WASM);
      const make = (delegate) => HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numHands: 2
      });
      try { return await make('GPU'); } catch { return make('CPU'); }
    })();
    promise.catch(() => { promise = null; }); // allow retry after a failure
  }
  return promise;
}

// MediaPipe result -> array of hands, each hand = 63 numbers (21 points x,y,z)
export const flattenHands = (res) => (res?.landmarks || []).map((h) => h.flatMap((p) => [p.x, p.y, p.z]));
