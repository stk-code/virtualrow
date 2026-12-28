/**
 * `house-porches` (docs/graphics-roadmap.md) — the small single home is the
 * commonest building on suburban courses (Boston 61), and every one of a
 * roof form had the same bare front: a door between two windows. A share now
 * draw `<id>-porch` (scripts/scenery_kit/tier_d_osm.py): a gabled entrance
 * portico on two posts over a deck and a step, its pediment to the street.
 * A building picks by its id hash. Pure.
 */
import { hashBuildingId } from './buildingPalette';

/** The kit models with a `-porch` sibling: the small homes in gable, hip, gambrel and steep. */
export const HOUSE_PORCH_BASES: ReadonlySet<string> = new Set(
  ['d-osm-residential-small', 'd-osm-house-small'].flatMap((home) => ['', '-hip', '-gambrel', '-steep'].map((form) => `${home}${form}`)),
);

/** The share of those that take it. */
export const HOUSE_PORCH_SHARE = 0.4;

/** The model a building of `id` draws with in place of `assetId`. */
export const housePorchId = (assetId: string, id: number): string =>
  HOUSE_PORCH_BASES.has(assetId) && (hashBuildingId(id ^ 0x5f1c8a63) % 1000) / 1000 < HOUSE_PORCH_SHARE ? `${assetId}-porch` : assetId;
