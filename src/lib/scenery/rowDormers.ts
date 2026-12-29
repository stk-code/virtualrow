/**
 * `row-dormers` (docs/graphics-roadmap.md) — the small home's gabled rows
 * were Boston's commonest buildings in the game (the porched three-by-two
 * alone one in twenty), each with the same bare roof. Now some of the gabled
 * rows set a dormer on each house's front slope (`_row_dormer` in
 * scripts/scenery_kit/tier_d_osm.py): a broken roofline, read from the
 * river. Picked before the porch and shutters, by the building's id. Pure.
 */
import { hashBuildingId } from './buildingPalette';

/** The gabled rows of the small home that have a dormered model. */
const DORMER_ROW = /^d-osm-residential-small-x(2|3|1-d2|2-d2|3-d2)$/;
/** The share of those rows that take dormers. */
export const ROW_DORMER_SHARE = 0.3;

/** Whether `assetId` is a row with a dormered model. */
export const hasRowDormers = (assetId: string): boolean => DORMER_ROW.test(assetId);

/** The model a row of `assetId` draws with: dormered for a share, by `id`. */
export const rowDormerId = (assetId: string, id: number): string =>
  hasRowDormers(assetId) && (hashBuildingId(id ^ 0x3d9b27e1) % 1000) / 1000 < ROW_DORMER_SHARE ? `${assetId}-dormers` : assetId;
