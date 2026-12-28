/**
 * `iron-balconies` (docs/graphics-roadmap.md) — the pitched seven-storey
 * block, Prague's, Vienna's and Paris's period block, split over bays,
 * shops, turrets and plain, the shop front the largest share. Its street
 * front in those cities as often carries wrought-iron balconies: a long one
 * across the middle bays of the piano nobile, single ones over the windows
 * above. A share of those without bays draw `<id>-ironwork`
 * (scripts/scenery_kit/tier_d_osm.py): stone slabs on corbels behind iron
 * railings. A building picks by its id hash. Pure.
 */
import { hashBuildingId } from './buildingPalette';

/** The kit models with an `-ironwork` sibling. */
export const IRONWORK_BASES: ReadonlySet<string> = new Set(['d-osm-residential-large-hip', 'd-osm-residential-large-mansard']);

/**
 * The share of those still plain that take it. Before the shops (0.45 of
 * what remains) and the turrets (0.6 after them): bays 25 %, balconies 19 %,
 * shops 25 %, turrets 19 %, plain 12 %, where the shops held 34 %.
 */
export const IRONWORK_SHARE = 0.25;

/** The model a building of `id` draws with in place of `assetId`. */
export const ironworkId = (assetId: string, id: number): string =>
  IRONWORK_BASES.has(assetId) && (hashBuildingId(id ^ 0x2c6b9e57) % 1000) / 1000 < IRONWORK_SHARE ? `${assetId}-ironwork` : assetId;
