/**
 * `stepped-gables` (docs/graphics-roadmap.md) — the narrow town house with
 * its gable to the street stood under a plain triangle, where Hamburg,
 * Lübeck, Amsterdam or Gdańsk raise the gable wall in steps past the roof.
 * In northern and central Europe (the caller gates the climate) a share of
 * them now draw `d-osm-residential-narrow-stepped`
 * (scripts/scenery_kit/tier_d_osm.py), each step under a light coping, so a
 * row reads as a sawtooth skyline from the water. A building picks by its id
 * hash. Pure.
 */
import type { TreeClimate } from './treeClimate';
import { hashBuildingId } from './buildingPalette';

/** The gable-fronted town house that may take the stepped gable. */
export const STEPPED_BASE = 'd-osm-residential-narrow';
/** Its stepped sibling. */
export const STEPPED_ID = 'd-osm-residential-narrow-stepped';
/** The share of them that take it. */
export const STEPPED_SHARE = 0.4;
/** Where stepped gables are built. */
export const STEPPED_CLIMATES: ReadonlySet<TreeClimate> = new Set<TreeClimate>(['oceanic', 'continental', 'boreal']);

/** The model a building of `id` draws with in place of `assetId`. */
export const steppedGableId = (assetId: string, id: number): string =>
  assetId === STEPPED_BASE && (hashBuildingId(id ^ 0x2c5e8f71) % 1000) / 1000 < STEPPED_SHARE ? STEPPED_ID : assetId;
