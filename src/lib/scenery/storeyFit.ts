/**
 * `storey-fit` (docs/graphics-roadmap.md) — the medium band runs from 7 to
 * 18 m and drew every home with the 13 m three-storey model, so a two-storey
 * house of 8–10 m (Boston's commonest) stood squashed to 0.6: storeys of
 * 2 m, windows half their height. A single plain hip, gable or mansard
 * three-storey home lower than `STOREY_LOW_MAX_M` now draws `<id>-low`
 * (scripts/scenery_kit/tier_d_osm.py), the same house two storeys high,
 * scaled from its own height. Pure.
 */

/** The models with a two-storey `-low` sibling. */
export const STOREY_LOW_BASES: ReadonlySet<string> = new Set([
  'd-osm-residential-medium',
  'd-osm-residential-medium-gable',
  'd-osm-residential-medium-mansard',
]);

/** The two-storey sibling's authored height (m): 6.8 m of wall and its roof. */
export const STOREY_LOW_H = 10;

/** Below this (m) a home is nearer two storeys than three: the geometric mean of 10 and 13. */
export const STOREY_LOW_MAX_M = Math.sqrt(STOREY_LOW_H * 13);

/** The model a single home of `heightM` draws in place of `roofedId`, or null to keep it. */
export const storeyLowId = (roofedId: string, heightM: number, single: boolean): string | null =>
  single && STOREY_LOW_BASES.has(roofedId) && heightM > 0 && heightM < STOREY_LOW_MAX_M ? `${roofedId}-low` : null;
