/**
 * `house-shutters` (docs/graphics-roadmap.md) — the small homes still plain
 * after `house-porches` had a bare front; a New England or French cottage
 * hangs a pair of shutters beside each window. A share of those draw
 * `<id>-shutters` (scripts/scenery_kit/tier_d_osm.py): two boards beside
 * each front window, in the door's paint. (The facade shader knows only a
 * window's own pane, not the wall beside it, so this is geometry.) A
 * building picks by its id hash. Pure.
 */
import { hashBuildingId } from './buildingPalette';
import { HOUSE_PORCH_BASES } from './housePorches';

/** The kit models with a `-shutters` sibling: the porch's single homes. */
export const HOUSE_SHUTTER_BASES: ReadonlySet<string> = HOUSE_PORCH_BASES;

/** The share of those still plain that take it (after the porches' 0.4: about a quarter of all). */
export const HOUSE_SHUTTER_SHARE = 0.45;

/**
 * The New England home's rows (`osmTerraces.ts`) in its four roof forms:
 * Boston's commonest models once the single homes varied (2026-12-28). The
 * terrace set serves `<row>-shutters`, boards beside each front window of
 * the front row.
 */
const SHUTTER_ROW = /^d-osm-residential-small-x[123](-d2)?(-(hip|steep|gambrel))?$/;

/** Whether `assetId` has a `-shutters` sibling. */
export const hasShutterVariant = (assetId: string): boolean =>
  HOUSE_SHUTTER_BASES.has(assetId) || (SHUTTER_ROW.test(assetId) && assetId !== 'd-osm-residential-small-x1');

/** The model a building of `id` draws with in place of `assetId`. */
export const houseShutterId = (assetId: string, id: number): string =>
  hasShutterVariant(assetId) && (hashBuildingId(id ^ 0x1f7a3c95) % 1000) / 1000 < HOUSE_SHUTTER_SHARE ? `${assetId}-shutters` : assetId;
