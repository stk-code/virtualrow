/**
 * `one-storey-shops` (docs/graphics-roadmap.md) — the small-band shop is two
 * storeys (5.5 m), and half of Boston's small shops (55 of 115) are one
 * storey: at 3 m or less they took it squashed to `HEIGHT_RATIO_MIN`, a
 * shopfront 1.6 m tall under upstairs windows at knee height. Below
 * `ONE_STOREY_MAX_M` the plain shop draws the one-storey shop instead (a
 * full shopfront, fascia, sign and parapet, 4 m to the cap), plain or under
 * an awning, scaled from its own height.
 */
import { hashBuildingId } from './buildingPalette';

/** The kit shop that has a one-storey sibling. */
export const ONE_STOREY_BASE = 'd-osm-commercial-small';
/** The one-storey shop, plain and under an awning. */
export const ONE_STOREY_IDS = ['d-osm-commercial-small-one', 'd-osm-commercial-small-one-awning'] as const;
/** Its authored height (m), to the top of the parapet. */
export const ONE_STOREY_H = 4.35;
/** Below this (m) a shop is nearer one storey than two: the geometric mean of 4.35 and 5.5. */
export const ONE_STOREY_MAX_M = Math.sqrt(ONE_STOREY_H * 5.5);

/** The one-storey shop a building of `heightM` draws in place of `id`, or null to keep it. */
export const oneStoreyShopId = (id: string, heightM: number, buildingId: number): string | null =>
  id === ONE_STOREY_BASE && heightM > 0 && heightM < ONE_STOREY_MAX_M ? ONE_STOREY_IDS[hashBuildingId(buildingId ^ 0x1f7d3c59) & 1]! : null;
