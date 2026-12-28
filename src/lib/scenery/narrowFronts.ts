/**
 * `narrow-fronts` (docs/graphics-roadmap.md) — a town plot of six or seven
 * metres took the 14 m three-storey block squeezed to its width: over the
 * Stonehaven and Clyde courses every such block near the water stood at
 * 0.46 of its width against its height, its 0.9 m windows drawn as slots.
 * The kit's narrow town house (7 m by 10 m, three storeys, its gable or its
 * eaves to the street) is that plot's own building. A footprint takes it
 * where it fits clearly better than the block, either way round.
 */
import { hashBuildingId } from './buildingPalette';

/** The kit building a narrow plot may take the town house for. */
export const NARROW_BASE = 'd-osm-residential-medium';
/** The town house: gable to the street, or eaves. */
export const NARROW_IDS = ['d-osm-residential-narrow', 'd-osm-residential-narrow-eaves'] as const;
/** How much better (in log-stretch of the worse axis) the town house must fit. */
export const NARROW_MARGIN = 0.2;

const misfit = (s: number): number => Math.abs(Math.log(s));

/**
 * The town house a footprint takes, or null to keep the block. `block` is
 * the block's worse-axis misfit as it would stand; `along`/`across` the
 * town house's stretches (footprint over model, against height) unturned.
 * `turn` stands the house a quarter turned, its front on the footprint's
 * other side.
 */
export const narrowFrontFor = (
  block: number,
  along: number,
  across: number,
  id: number,
): { id: string; turn: boolean } | null => {
  const straight = Math.max(misfit(along), misfit(across));
  // Turned, the house's 7 m front lies along the footprint's other side.
  const turned = Math.max(misfit((along * 7) / 10), misfit((across * 10) / 7));
  const best = Math.min(straight, turned);
  if (!(best < block - NARROW_MARGIN)) return null;
  return { id: NARROW_IDS[hashBuildingId(id ^ 0x6b43a9b5) & 1]!, turn: turned < straight };
};
