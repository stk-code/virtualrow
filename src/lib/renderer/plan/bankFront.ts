/**
 * `waterfront` and `bank-paths` — the bank strip's per-vertex record of its
 * built edge and riverside path, and the WGSL constants the ground shader
 * draws them with (`bank.wgsl`).
 *
 * Eight floats a vertex: stone, piling and timber weights, metres along the
 * shore (courses and boards are laid on it), metres of paving, the path's
 * weight and its metres from the water, and the wall's lift.
 */
import { WATERFRONT_LOOK, type WaterfrontForProgress, type WaterfrontMaterial } from '../../scenery/waterfront';

export const FRONT_FLOATS = 8;
const MATERIAL_SLOTS: readonly WaterfrontMaterial[] = ['stone', 'piling', 'timber'];
const ALONG_SLOT = 3;
const PAVE_SLOT = 4;
const PATH_WEIGHT_SLOT = 5;
const PATH_METRES_SLOT = 6;
const LIFT_SLOT = 7;

/** Half the width of a riverside path, metres. */
export const PATH_HALF_WIDTH_M = 1.4;
/** A path mapped nearer the water than this is drawn here, so its water side stays on land. */
export const PATH_MIN_M = 2.2;

export interface BankFronts {
  readonly waterfrontForProgress?: WaterfrontForProgress | undefined;
  /** Metres from the water to the riverside path, or null where none runs. */
  readonly bankPathForProgress?: ((progress: number, side: 'left' | 'right') => number | null) | undefined;
}

/**
 * Writes one row's record into `out` and returns the wall's lift there.
 * `out`'s path metres are kept from the row before where a path ends, so the
 * weight fades it in place instead of swinging it to the water.
 */
export const writeBankFront = (
  fronts: BankFronts,
  progress: number,
  side: 'left' | 'right',
  alongM: number,
  out: Float32Array,
): number => {
  const sample = fronts.waterfrontForProgress?.(progress, side) ?? { kind: 'soft', liftM: 0 };
  const look = WATERFRONT_LOOK[sample.kind];
  MATERIAL_SLOTS.forEach((material, k) => {
    out[k] = look.material === material ? 1 : 0;
  });
  out[ALONG_SLOT] = alongM;
  out[PAVE_SLOT] = look.paveM;
  const path = fronts.bankPathForProgress?.(progress, side) ?? null;
  out[PATH_WEIGHT_SLOT] = path === null ? 0 : 1;
  if (path !== null) out[PATH_METRES_SLOT] = Math.max(PATH_MIN_M, path);
  out[LIFT_SLOT] = sample.liftM;
  return sample.liftM;
};

/** The constants `bank.wgsl` draws the edge and the path with. */
export const bankFrontWgsl = (on: {
  readonly waterfront: boolean;
  readonly paths: boolean;
  /** The water's height and the soft bank's above it, metres. */
  readonly waterY: number;
  readonly bankLiftM: number;
}): string => `
const WATERFRONT: bool = ${on.waterfront};
const BANK_PATHS: bool = ${on.paths};
const PATH_HALF_WIDTH_M: f32 = ${PATH_HALF_WIDTH_M};
const WATER_LEVEL_Y: f32 = ${on.waterY.toFixed(3)};
const BANK_LIFT_M: f32 = ${on.bankLiftM.toFixed(3)};
`;
