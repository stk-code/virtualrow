/**
 * `waterfront` — what each kind of bank edge (`utils/waterfronts.ts`) looks
 * like: how far its wall stands above the soft bank, what it is built of,
 * how much of the land behind is paved, and which waterline kit pieces it
 * has no room for.
 *
 * The wall is the bank strip's own lip, raised: one continuous face that
 * follows the shore on every tier with no draw of its own. The ground behind
 * it stands level with its top for {@link APRON_LEVEL_M} and eases back to
 * the bank by {@link APRON_BACK_M}. Everything standing on the bank is lifted
 * by the same rule ({@link waterfrontLiftAt}). Pure.
 */
import type { WaterfrontKind } from '../utils/waterfronts';

export type WaterfrontMaterial = 'stone' | 'piling' | 'timber';

export interface WaterfrontLook {
  /** Metres the wall's top stands above the soft bank. */
  readonly liftM: number;
  readonly material: WaterfrontMaterial | null;
  /** Metres of paving behind the wall; 0 for grass up to the edge. */
  readonly paveM: number;
}

export const WATERFRONT_LOOK: Readonly<Record<WaterfrontKind, WaterfrontLook>> = {
  soft: { liftM: 0, material: null, paveM: 0 },
  promenade: { liftM: 1, material: 'stone', paveM: 7 },
  quay: { liftM: 1.3, material: 'stone', paveM: 4.5 },
  harbour: { liftM: 1.4, material: 'piling', paveM: 18 },
  timber: { liftM: 0.5, material: 'timber', paveM: 0 },
};

/** The land stands level with the wall's top this far in from the water, metres. */
export const APRON_LEVEL_M = 10;
/** …and is back at the bank's own height by here. Both are bank-strip columns, so the mesh follows the rule exactly. */
export const APRON_BACK_M = 40;
/** The edge is soft this far from each end of the course: the turning basins and the boathouse stand on a low bank. */
export const TERMINUS_SOFT_M = 80;
/** A wall runs down to the soft bank over this far along the shore, metres. */
export const LIFT_EASE_M = 12;

/** The kind and the lift of a bank at a place along the course. */
export interface WaterfrontSample {
  readonly kind: WaterfrontKind;
  /** Metres the wall's top stands above the soft bank here, eased along the shore. */
  readonly liftM: number;
}

export type WaterfrontForProgress = (progress: number, side: 'left' | 'right') => WaterfrontSample;

/**
 * The waterfront along a course `lengthM` long, from its kinds by distance.
 * Soft within {@link TERMINUS_SOFT_M} of either end.
 */
export const waterfrontForProgress = (
  kindAt: (alongM: number, side: 'left' | 'right') => WaterfrontKind,
  lengthM: number,
): WaterfrontForProgress => {
  const at = (alongM: number, side: 'left' | 'right'): WaterfrontKind =>
    alongM < TERMINUS_SOFT_M || alongM > lengthM - TERMINUS_SOFT_M ? 'soft' : kindAt(alongM, side);
  return (progress, side) => {
    const along = Math.max(0, Math.min(1, progress)) * lengthM;
    let lift = 0;
    for (const k of [-1, -0.5, 0, 0.5, 1]) lift += WATERFRONT_LOOK[at(along + k * LIFT_EASE_M, side)].liftM / 5;
    return { kind: at(along, side), liftM: lift };
  };
};

/** The share of the wall's lift the ground has `fromWaterM` in from the water: 0 on the water. */
export const apronShare = (fromWaterM: number): number => {
  if (fromWaterM < 0) return 0;
  if (fromWaterM <= APRON_LEVEL_M) return 1;
  return Math.max(0, (APRON_BACK_M - fromWaterM) / (APRON_BACK_M - APRON_LEVEL_M));
};

/** Metres to lift something standing on the bank `fromWaterM` in from the water. */
export const waterfrontLiftAt = (sample: WaterfrontSample, fromWaterM: number): number =>
  sample.liftM * apronShare(fromWaterM);

/** Kit walls scattered by profile: the edge itself is drawn now, where the map has one. */
const WALL_IDS: ReadonlySet<string> = new Set([
  'f04-bank-masonry-wall',
  'f05-bank-sheet-piling',
  'f08-bank-pile-revetment',
  'f09-bank-concrete-step',
]);
/** Pieces of a natural waterline, which a built edge has no room for. */
const SOFT_EDGE_PREFIXES = ['f01-', 'f02-', 'f03-', 'f06-', 'f07-', 'f17-', 'f20-', 'f48-', 'f49-', 'e11-', 'd-nl-06-'] as const;
/** Ground cover that grows on earth, not on paving. */
const PLANT_PREFIXES = ['f18-', 'f19-', 'f21-', 'f22-', 'f23-', 'f24-', 'f25-', 'f26-', 'e09-', 'e13-', 'e14-'] as const;
/** A soft-edge piece further in than this is not at the waterline. */
const SOFT_EDGE_REACH_M = 8;

const startsWithAny = (id: string, prefixes: readonly string[]): boolean => prefixes.some((p) => id.startsWith(p));

/** True where the waterfront has no place for the kit piece `id`, `fromWaterM` in from the water. */
export const clashesWithWaterfront = (id: string, kind: WaterfrontKind, fromWaterM: number): boolean => {
  if (WALL_IDS.has(id)) return true;
  if (kind === 'soft') return false;
  if (startsWithAny(id, SOFT_EDGE_PREFIXES)) return fromWaterM < SOFT_EDGE_REACH_M;
  if (startsWithAny(id, PLANT_PREFIXES)) return fromWaterM < WATERFRONT_LOOK[kind].paveM + 0.5;
  return false;
};
