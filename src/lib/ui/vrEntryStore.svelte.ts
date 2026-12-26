/**
 * The home screen's "Row in VR" switch (#1418): the store probes the device
 * once at mount, the rower's choice persists in localStorage, and the actual
 * `requestSession` runs inside the Start tap — browsers only allow it from a
 * user gesture. Pattern: `speedModeStore.svelte.ts`.
 */
import { readGraphicsFeatures } from '../adapters/graphicsFeatureSource';
import { xrCapability } from '../renderer/engine/xrCapability';
import { publishXrState } from '../renderer/engine/xrSession';

/** `'1'` is on; anything else is off. */
export const VR_ENTRY_STORAGE_KEY = 'virtualrow:vr-entry';

const readChoice = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(VR_ENTRY_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

const writeChoice = (on: boolean): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VR_ENTRY_STORAGE_KEY, on ? '1' : '0');
  } catch {
    // Private mode / quota: the choice still applies for this session.
  }
};

export class VrEntryStore {
  /** True once `probe()` found a device that can present an immersive WebGPU session. */
  vrReady = $state(false);
  probed = $state(false);
  /** The rower's choice. */
  rowInVr = $state(readChoice());
  /** The `xr` graphics flag for this page (`?gfx=xr`, the debug panel, the build). */
  readonly flagOn: boolean =
    typeof window === 'undefined' ? false : readGraphicsFeatures(window, undefined).flags.xr === true;

  constructor(flagOn?: boolean) {
    // A test (or a caller with the flag already resolved) overrides the page default.
    if (flagOn !== undefined) this.flagOn = flagOn;
  }

  /** The switch is offered: probed and ready, and the `xr` flag on for this page. */
  readonly visible = $derived(this.probed && this.vrReady && this.flagOn);

  /** Once, at mount. No-op without WebXR. */
  probe(nav: { xr?: XRSystem | undefined } | undefined = navigator): void {
    void xrCapability({ navigator: nav }).then((capability) => {
      this.vrReady = capability === 'vr-ready';
      this.probed = true;
    });
  }

  setRowInVr(next: boolean): void {
    this.rowInVr = next;
    writeChoice(next);
  }
}

let started: Promise<XRSession | null> | null = null;
let session: XRSession | null = null;

/** Inside the Start tap: an immersive session can only be asked for from a gesture. Idempotent until ended. */
export const requestVrSession = (xr: XRSystem | undefined): Promise<XRSession | null> => {
  if (started) return started;
  started = xr
    ? xr.requestSession('immersive-vr', { requiredFeatures: ['webgpu'], optionalFeatures: ['layers'] }).then(
        (next) => {
          session = next;
          return next;
        },
        () => {
          publishXrState({ state: 'failed' });
          return null;
        },
      )
    : Promise.resolve(null);
  return started;
};

/** What the row page hands its canvas host; null when no session was asked for. */
export const takeVrSession = (): Promise<XRSession | null> | null => started;

/** The row is left: close what the tap opened, also if it resolves later. */
export const endVrSession = (): void => {
  const opened = started;
  started = null;
  session?.end();
  session = null;
  void opened?.then((next) => next?.end());
};

/** Tests only. */
export const resetVrSessionForTests = (): void => {
  started = null;
  session = null;
};
