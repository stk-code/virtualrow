/**
 * `block-oriels` (docs/graphics-roadmap.md) — the seven-storey block with a
 * pitched roof (hip or mansard, some 150 on Prague's route) had no variant
 * of its front: the flat block's balconies, setbacks and ribbons never
 * reached it. A share of those now draw `<id>-oriel`
 * (scripts/scenery_kit/tier_d_osm.py): two bay windows from over the ground
 * floor to under the eave, the Erker of Prague's and Vienna's period blocks.
 * A building picks by its id hash. Pure.
 */
import { hashBuildingId } from './buildingPalette';

/** The kit models with an `-oriel` sibling. */
export const BLOCK_ORIEL_BASES: ReadonlySet<string> = new Set(['d-osm-residential-large-hip', 'd-osm-residential-large-mansard', 'd-osm-residential-large']);

/** The share of those that take it. */
// `variant-balance`: with `house-shops` (0.45 of those left) after it, the
// pitched block splits about a third each: oriels, shops, plain.
export const BLOCK_ORIEL_SHARE = 0.33;

/** The model a building of `id` draws with in place of `assetId`. */
export const blockOrielId = (assetId: string, id: number): string =>
  BLOCK_ORIEL_BASES.has(assetId) && (hashBuildingId(id ^ 0x1f6b3c59) % 1000) / 1000 < BLOCK_ORIEL_SHARE ? `${assetId}-oriel` : assetId;
