import { mat4Invert, type Mat4 } from '../math/mat4';
import { DEBUG_TOOLS } from '../../deployEnv';
import type { RideFrame } from './rideFrame';
import { createXrHud, hudValuesFrom, type XrHud } from './xrHud';
import { scratchXrEyePose, xrEyePose, xrRigMatrix, type XrRigAnchor } from './xrRig';

export const XR_PROJECTION_SCALE_FACTOR = 0.7;
/** What the eyes show while the scene builds: the flat page's loading surface. */
export const XR_LOADING_COLOUR = { r: 0.04, g: 0.08, b: 0.12, a: 1 } as const;

export type XrPresentationState = 'entering' | 'presenting' | 'ended' | 'failed';

export interface XrState {
  readonly state: XrPresentationState;
  readonly frames: number;
  readonly eyes: number;
  readonly eyeWidth: number;
  readonly eyeHeight: number;
  readonly hud: 'quad-layer' | 'unavailable';
}

const XR_STATE_GLOBAL = '__ROWER3D_XR_STATE';

let xrState: XrState = {
  state: 'entering',
  frames: 0,
  eyes: 0,
  eyeWidth: 0,
  eyeHeight: 0,
  hud: 'unavailable',
};

/** The presentation's state, published on `globalThis.__ROWER3D_XR_STATE` outside production. */
export const publishXrState = (patch: Partial<XrState>): void => {
  xrState = { ...xrState, ...patch };
  if (DEBUG_TOOLS) Reflect.set(globalThis, XR_STATE_GLOBAL, xrState);
};

/** One eye's camera and where its image goes. */
export interface SceneEye {
  readonly view: Mat4;
  readonly proj: Mat4;
  readonly position: Float32Array;
  readonly lookAt: Float32Array;
  readonly fovY: number;
  readonly width: number;
  readonly height: number;
  readonly output: GPUTextureView;
}

export interface XrFrameInputs {
  readonly anchor: XrRigAnchor;
  readonly rideFrame: RideFrame | null;
}

/** What the scene is given while presenting. */
export interface SceneXr {
  /** Null until the session presents, or when the frame has no viewer pose. */
  eyesFor(xrFrame: XRFrame, inputs: XrFrameInputs): ReadonlyArray<SceneEye> | null;
  /** The per-eye pixel size while presenting; null sends the scene back to its canvas. */
  outputSize(): { readonly width: number; readonly height: number } | null;
}

export interface XrPresentationDeps {
  readonly device: GPUDevice;
  readonly session: XRSession;
  readonly colorFormat: GPUTextureFormat;
  /** The session ended (headset exit, a newer presentation taking over) or failed. */
  readonly onEnd: () => void;
  /** Tests inject a canvas for the HUD's 2D context. */
  readonly makeCanvas?: () => HTMLCanvasElement | null;
}

export interface XrPresentation {
  readonly scene: SceneXr;
  /** Fill both eyes with `XR_LOADING_COLOUR`; a no-op before the session presents. */
  clear(xrFrame: XRFrame): void;
  dispose(): void;
}

// One presenter per page: a newer presentation retires the previous one.
let activeFinish: ((state: 'ended' | 'failed') => void) | null = null;

export const createXrPresentation = (deps: XrPresentationDeps): XrPresentation | null => {
  // One presenter per page: retire the previous one before this one publishes.
  activeFinish?.('ended');
  activeFinish = null;
  let binding: XRGPUBinding;
  let layer: XRProjectionLayer;
  try {
    binding = new XRGPUBinding(deps.session, deps.device);
    // The scene's own canvas format, so no pass needs a second pipeline; the
    // scene draws into its own depth32float targets, so no depth format here.
    layer = binding.createProjectionLayer({
      colorFormat: deps.colorFormat,
      scaleFactor: XR_PROJECTION_SCALE_FACTOR,
    });
  } catch {
    publishXrState({ state: 'failed' });
    return null;
  }
  const hud: XrHud = createXrHud({
    device: deps.device,
    binding,
    session: deps.session,
    ...(deps.makeCanvas ? { makeCanvas: deps.makeCanvas } : {}),
  });

  let presenting = false;
  let finished = false;
  let referenceSpace: XRReferenceSpace | null = null;
  let frames = 0;
  let eyes = 0;
  const rig = new Float32Array(16);
  const rigInverse = new Float32Array(16);
  const slots = [scratchXrEyePose(), scratchXrEyePose()];

  const finish = (state: 'ended' | 'failed'): void => {
    if (finished) return;
    finished = true;
    presenting = false;
    if (activeFinish === finish) activeFinish = null;
    publishXrState({ state });
    deps.onEnd();
  };

  const onSessionEnd = (): void => finish('ended');
  deps.session.addEventListener('end', onSessionEnd);

  publishXrState({
    state: 'entering',
    frames: 0,
    eyes: 0,
    eyeWidth: layer.textureWidth,
    eyeHeight: layer.textureHeight,
    hud: 'unavailable',
  });
  deps.session
    .requestReferenceSpace('local-floor')
    .then((space) => {
      referenceSpace = space;
      hud.start(space);
      return deps.session.updateRenderState({ layers: [layer, ...hud.layers()] });
    })
    .then(() => {
      presenting = true;
      publishXrState({ state: 'presenting', hud: hud.status });
    }, () => finish('failed'));

  const clearEye = (view: XRView, encoder: GPUCommandEncoder): void => {
    const sub = binding.getViewSubImage(layer, view);
    const pass = encoder.beginRenderPass({
      label: 'xr-loading',
      colorAttachments: [
        {
          view: sub.colorTexture.createView(sub.getViewDescriptor()),
          loadOp: 'clear',
          clearValue: XR_LOADING_COLOUR,
          storeOp: 'store',
        },
      ],
    });
    pass.end();
  };

  const presentation: XrPresentation = {
    scene: {
      eyesFor: (xrFrame, inputs) => {
        if (!presenting || referenceSpace === null) return null;
        const pose = xrFrame.getViewerPose(referenceSpace);
        if (!pose) return null;
        xrRigMatrix(rig, inputs.anchor);
        if (!mat4Invert(rigInverse, rig)) return null;
        const count = Math.min(2, pose.views.length);
        const result: SceneEye[] = [];
        for (let i = 0; i < count; i++) {
          const view = pose.views[i]!;
          const sub = binding.getViewSubImage(layer, view);
          const slot = slots[i]!;
          xrEyePose(slot, rig, rigInverse, view.transform, view.projectionMatrix);
          result.push({
            view: slot.view,
            proj: view.projectionMatrix,
            position: slot.position,
            lookAt: slot.lookAt,
            fovY: slot.fovY,
            width: sub.viewport.width,
            height: sub.viewport.height,
            output: sub.colorTexture.createView(sub.getViewDescriptor()),
          });
        }
        hud.update(xrFrame, hudValuesFrom(inputs.rideFrame), inputs.anchor);
        frames += 1;
        eyes = result.length;
        if (frames === 1 || frames % 60 === 0) publishXrState({ frames, eyes });
        return result;
      },
      outputSize: () =>
        presenting ? { width: layer.textureWidth, height: layer.textureHeight } : null,
    },
    clear: (xrFrame) => {
      if (!presenting || referenceSpace === null) return;
      const pose = xrFrame.getViewerPose(referenceSpace);
      const views = pose ? pose.views : [];
      const encoder = deps.device.createCommandEncoder({ label: 'xr-loading' });
      for (const view of views) clearEye(view, encoder);
      deps.device.queue.submit([encoder.finish()]);
    },
    dispose: () => {
      deps.session.removeEventListener('end', onSessionEnd);
      hud.dispose();
      layer.destroy();
      if (activeFinish === finish) activeFinish = null;
    },
  };

  activeFinish = finish;
  return presentation;
};
