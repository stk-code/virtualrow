/**
 * `shop-fronts` (docs/graphics-roadmap.md) — with the homes varied, the small
 * shop's three looks (`shop-variants`: plain, cornice, awning) each held
 * about 2.8 % of Boston's buildings, the commonest models there. A share of
 * every one now draws one of two more fronts (scripts/scenery_kit/tier_d_osm.py):
 * `-twin`, two shopfronts on stall risers with a street door between and two
 * signs, four windows upstairs under a dentil course; `-false-front`, a
 * stepped parapet with a name panel over the shop door. A building picks
 * by its id hash. Pure.
 */
import { hashBuildingId } from './buildingPalette';

/** The small shop's looks that may take another front. */
export const SHOP_FRONT_BASES: ReadonlySet<string> = new Set(['d-osm-commercial-small', 'd-osm-commercial-small-cornice', 'd-osm-commercial-small-awning']);

/** The fronts, in equal parts. */
export const SHOP_FRONTS = ['twin', 'false-front'] as const;

/** The share of those that take one. */
export const SHOP_FRONT_SHARE = 0.4;

/** The model a building of `id` draws with in place of `assetId`. */
export const shopFrontId = (assetId: string, id: number): string => {
  if (!SHOP_FRONT_BASES.has(assetId)) return assetId;
  const u = (hashBuildingId(id ^ 0x2d7c4e93) % 1000) / 1000;
  if (u >= SHOP_FRONT_SHARE) return assetId;
  return `d-osm-commercial-small-${SHOP_FRONTS[u < SHOP_FRONT_SHARE / 2 ? 0 : 1]}`;
};
