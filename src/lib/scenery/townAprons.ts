/**
 * `town-aprons` (docs/graphics-roadmap.md) — the paving round a town
 * building.
 *
 * A shop row or a city block stood straight on the lawn, grass up to the
 * shopfront, which read as a model set on a board. In a town the ground at
 * a building's foot is paved: a pavement in front, a yard behind. Here a
 * town building (commercial, apartments, a residential block; not a house
 * with a garden, a works or a church) stands on the kit's apron slab,
 * stretched to its footprint plus `APRON_MARGIN_M`, one per footprint (a
 * repeated row shares one). Touching neighbours' aprons would share a
 * plane, so each sits a hash-picked centimetre or few higher. Pure.
 */
import { hashBuildingId } from './buildingPalette';

export const APRON_ID = 'd-osm-apron';
/** The apron model's half size (m) as authored. */
export const APRON_HALF_M = 5;
/** Paving beyond the walls on every side (m). */
export const APRON_MARGIN_M = 2;

const TOWN_PREFIXES = ['d-osm-commercial-', 'd-osm-apartments-', 'd-osm-residential-medium', 'd-osm-residential-large'];

/** Whether the kit building `assetId` stands on paving. */
export const takesApron = (assetId: string): boolean => TOWN_PREFIXES.some((p) => assetId.startsWith(p));

/** The apron's lift (m) above the building's footing for the building `id`: 2–6 cm in 1 cm steps. */
export const apronLift = (id: number): number => 0.02 + (hashBuildingId(id ^ 0x3c6ef372) % 5) * 0.01;

/**
 * `wide-aprons` — at 2 m the paving was a thin grey hem with lawn between
 * every two blocks. At 4.5 m the aprons of a street's neighbours meet, so the
 * ground between town buildings reads as pavement and yard.
 */
export const WIDE_APRON_MARGIN_M = 4.5;

/** The apron's XZ stretch for a footprint `halfAlong` by `halfAcross` metres. */
export const apronScale = (halfAlong: number, halfAcross: number, margin = APRON_MARGIN_M): [number, number] => [
  (halfAlong + margin) / APRON_HALF_M,
  (halfAcross + margin) / APRON_HALF_M,
];
