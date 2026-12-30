/**
 * `bank-planting` — what grows or stands on the bank, by the land the map
 * shows there (`utils/waterfronts.ts`): tall grass in drifts over a meadow,
 * ferns and bramble under a wood, reed stands at a wetland's edge, a rough
 * verge elsewhere; on a built edge the rail of a promenade and the bollards
 * of a quay or a harbour. A park's or a garden's lawn stays mown.
 *
 * Pure: a plan in metres along the course and in from the water, the same
 * for a route every time, then its place in the scene.
 */
import type { WaterfrontKind, WaterfrontLand } from '../utils/waterfronts';
import { seededRandom } from './seededRandom';

export interface BankPlant {
  readonly id: string;
  readonly alongM: number;
  readonly fromWaterM: number;
  /** Radians off lying along the bank. */
  readonly turn: number;
  readonly scale: number;
}

/** One clump: `count` plants within `spreadM` of its middle, `reach` metres in from the water. */
interface Drift {
  readonly everyM: number;
  readonly count: readonly [number, number];
  readonly spreadM: number;
  readonly reach: readonly [number, number];
  readonly scale: readonly [number, number];
  /** Plants with their shares; the first whose share the roll falls under. */
  readonly mix: readonly (readonly [string, number])[];
}

const GRASS = ['f48-grass-margin', 'f48-grass-margin-b', 'f48-grass-margin-c'] as const;

/** Each soft land's drifts; land not named here grows nothing extra. */
export const LAND_DRIFTS: Readonly<Partial<Record<WaterfrontLand, readonly Drift[]>>> = {
  meadow: [
    { everyM: 13, count: [3, 6], spreadM: 5, reach: [2.5, 14], scale: [0.8, 1.35], mix: [[GRASS[1], 0.5], [GRASS[2], 1]] },
    { everyM: 90, count: [1, 3], spreadM: 3, reach: [4, 16], scale: [0.8, 1.4], mix: [['f25-bramble-scrub', 1]] },
  ],
  verge: [{ everyM: 26, count: [2, 5], spreadM: 4, reach: [2.5, 9], scale: [0.7, 1.1], mix: [[GRASS[0], 0.4], [GRASS[2], 1]] }],
  unknown: [
    { everyM: 24, count: [2, 5], spreadM: 4, reach: [2.5, 12], scale: [0.7, 1.2], mix: [[GRASS[1], 0.5], [GRASS[2], 1]] },
    { everyM: 120, count: [1, 3], spreadM: 3, reach: [4, 14], scale: [0.7, 1.2], mix: [['f25-bramble-scrub', 1]] },
  ],
  wood: [
    { everyM: 12, count: [3, 6], spreadM: 3, reach: [1.5, 9], scale: [1.1, 2], mix: [['f26-fern-clump', 1]] },
    { everyM: 34, count: [1, 3], spreadM: 4, reach: [2, 11], scale: [0.8, 1.5], mix: [['f25-bramble-scrub', 1]] },
  ],
  wild: [
    { everyM: 9, count: [4, 8], spreadM: 3.5, reach: [0.6, 4.5], scale: [0.85, 1.35], mix: [['f20-reed-stand', 0.6], ['e11-reed-bed-clump', 1]] },
    { everyM: 22, count: [2, 5], spreadM: 4, reach: [3, 12], scale: [0.8, 1.3], mix: [[GRASS[1], 1]] },
  ],
};

export const RAIL_ID = 'a11-bank-railing';
export const BOLLARD_ID = 'f43-mooring-bollard';
/** A rail section's length, metres, and how far in from the wall's face it stands. */
export const RAIL_PIECE_M = 2.44;
export const RAIL_INSET_M = 0.55;
/** Of each {@link RAIL_RUN_M} of promenade this share has a rail: steps and landings between. */
export const RAIL_RUN_M = 60;
export const RAIL_SHARE = 0.55;
const BOLLARD_EVERY_M: Readonly<Partial<Record<WaterfrontKind, number>>> = { quay: 14, harbour: 18 };
const BOLLARD_INSET_M = 0.7;

const between = ([lo, hi]: readonly [number, number], roll: number): number => lo + (hi - lo) * roll;

/** What the bank at `alongM` is, from the packed strip. */
export interface BankPlace {
  readonly kind: WaterfrontKind;
  readonly land: WaterfrontLand;
}

/**
 * The plants and fittings along one bank of a course `lengthM` long.
 * `density` (0..1, the tier's budget) thins the drifts, not the rails.
 */
export const planBankPlanting = (
  lengthM: number,
  placeAt: (alongM: number) => BankPlace,
  density: number,
  seed: number,
): BankPlant[] => {
  const out: BankPlant[] = [];
  const inCourse = (m: number): boolean => m >= 0 && m <= lengthM;
  Object.entries(LAND_DRIFTS).forEach(([land, drifts], l) => {
    drifts.forEach((drift, d) => {
      for (let k = 0; k * drift.everyM < lengthM; k += 1) {
        const roll = (n: number): number => seededRandom(seed + l * 7919 + d * 1009 + k * 31 + n * 0.37);
        const middle = (k + roll(0)) * drift.everyM;
        if (roll(1) >= density) continue;
        const reach = between(drift.reach, roll(2) ** 1.4);
        const plants = Math.round(between(drift.count, roll(3)));
        for (let i = 0; i < plants; i += 1) {
          const alongM = middle + (roll(10 + i * 5) - 0.5) * 2 * drift.spreadM;
          if (!inCourse(alongM)) continue;
          const here = placeAt(alongM);
          if (here.kind !== 'soft' || here.land !== land) continue;
          const pick = roll(11 + i * 5);
          const id = drift.mix.find(([, share]) => pick < share)?.[0];
          if (id === undefined) continue;
          out.push({
            id,
            alongM,
            fromWaterM: Math.max(drift.reach[0], Math.min(drift.reach[1], reach + (roll(12 + i * 5) - 0.5) * drift.spreadM)),
            turn: (roll(13 + i * 5) - 0.5) * Math.PI,
            scale: between(drift.scale, roll(14 + i * 5)),
          });
        }
      }
    });
  });
  for (let m = RAIL_PIECE_M / 2; m < lengthM; m += RAIL_PIECE_M) {
    const run = Math.floor(m / RAIL_RUN_M);
    // The whole piece stands on the promenade, not half over its end.
    const built = [m - RAIL_PIECE_M, m + RAIL_PIECE_M].every((e) => inCourse(e) && placeAt(e).kind === 'promenade');
    if (built && seededRandom(seed + 101 + run) < RAIL_SHARE) {
      out.push({ id: RAIL_ID, alongM: m, fromWaterM: RAIL_INSET_M, turn: 0, scale: 1 });
    }
  }
  for (const kind of ['quay', 'harbour'] as const) {
    const every = BOLLARD_EVERY_M[kind] ?? Infinity;
    for (let m = every / 2; m < lengthM; m += every) {
      if (placeAt(m).kind === kind) out.push({ id: BOLLARD_ID, alongM: m, fromWaterM: BOLLARD_INSET_M, turn: 0, scale: 1 });
    }
  }
  return out;
};

/** Where a plant `outM` from the course's line on `side`, `alongM` along it, stands: x, z and the yaw along the bank. */
export const placeBeside = (
  course: readonly (readonly [number, number])[],
  alongM: number,
  side: 'left' | 'right',
  outM: number,
): { x: number; z: number; yaw: number } | null => {
  let from = 0;
  for (let i = 1; i < course.length; i += 1) {
    const a = course[i - 1];
    const b = course[i];
    if (!a || !b) continue;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len > 0 && alongM <= from + len) {
      const t = Math.max(0, alongM - from) / len;
      const sign = side === 'left' ? -1 : 1;
      return {
        x: a[0] + dx * t + ((-dz / len) * sign * outM),
        z: a[1] + dz * t + ((dx / len) * sign * outM),
        // A model's long axis is X; a turn by θ takes it to (cos θ, −sin θ).
        yaw: Math.atan2(-dz, dx),
      };
    }
    from += len;
  }
  return null;
};
