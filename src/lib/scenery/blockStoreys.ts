/**
 * `block-storeys` (docs/graphics-roadmap.md) — the large band's block is
 * seven storeys (26 m authored), and Boston's large blocks near the water
 * are mostly 17 to 21 m: five storeys, squashed to 0.65-0.8, storeys of
 * 2.1 m and windows wide and flat. Below `FIVE_MAX_M` the block (flat, hip
 * or mansard) draws its five-storey sibling, two floors lower, scaled from
 * its own height; the flat one with balcony stacks on some.
 */
import { hashBuildingId } from './buildingPalette';

/** The seven-storey blocks with a five-storey sibling `<id>-five`. */
export const FIVE_BASES: ReadonlySet<string> = new Set([
  'd-osm-residential-large',
  'd-osm-residential-large-hip',
  'd-osm-residential-large-mansard',
]);
/** The flat five-storey block with balconies, for some of the flat ones. */
export const FIVE_BALCONIES = 'd-osm-residential-large-five-balconies';
/** The large band's authored height (m) scaled by the walls' 17.6 m over 24 m. */
export const FIVE_H = (26 * 17.6) / 24;
/** Below this (m) a block is nearer five storeys than seven: the geometric mean of the two heights. */
export const FIVE_MAX_M = Math.sqrt(FIVE_H * 26);

/** The ids `block-storeys` draws. */
export const FIVE_IDS: readonly string[] = [...[...FIVE_BASES].map((b) => `${b}-five`), FIVE_BALCONIES];

/** The five-storey block a building of `heightM` draws in place of `roofedId`, or null to keep it. */
export const fiveStoreyId = (roofedId: string, heightM: number, id: number): string | null => {
  if (!FIVE_BASES.has(roofedId) || !(heightM > 0 && heightM < FIVE_MAX_M)) return null;
  if (roofedId === 'd-osm-residential-large' && (hashBuildingId(id ^ 0x5c2e9d17) & 1) === 1) return FIVE_BALCONIES;
  return `${roofedId}-five`;
};
