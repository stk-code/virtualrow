/**
 * `house-grounds`, `mapped-ways`, `field-trails` — the route's own data
 * turned into what `groundPlan.ts` lays out: which box each drawn building
 * covers and what it is used for, and what may not stand on a way.
 */
import { buildingKitKeyForSpec, type BuildingSpec } from './buildingKit';
import { patchBox, boxIndex, type GroundPatch } from './groundPatches';
import type { GroundHouse, GroundProp, HouseUse } from './groundPlan';
import { SCENERY_FOOTPRINTS } from './sceneryFootprints.generated';

/** A kit instance as the route lists it: `scale` in metres per metre of model. */
export interface PlacedModel {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly rotationY: number;
  readonly scale: number;
}

/** The map's buildings, as boxes standing on the ground. */
export const housesOfSpecs = (specs: readonly BuildingSpec[]): GroundHouse[] =>
  specs.map((b) => ({ x: b.x, z: b.z, yaw: b.yaw ?? 0, halfAlong: b.halfWidth, halfAcross: b.halfDepth, use: useOf(b) }));

/** A house taller than this is let in flats: no garden terrace of its own, metres. */
export const HOME_MAX_HEIGHT_M = 9.5;

const useOf = (b: BuildingSpec): HouseUse => {
  const { profile, sizeBand } = buildingKitKeyForSpec(b);
  if (profile === 'industrial') return 'works';
  if (profile === 'residential' || profile === 'house') return sizeBand === 'large' || b.height > HOME_MAX_HEIGHT_M || 4 * b.halfWidth * b.halfDepth > 420 ? 'block' : 'home';
  return profile === 'commercial' || profile === 'apartments' ? 'block' : 'other';
};

const REGIONAL_HOME = /villa|cottage|clapboard|canal-house|farmhouse/;
const REGIONAL_WORKS = /mill\b|barn|warehouse|brick-mill/;
const REGIONAL_BLOCK = /terrace|panelak|office|palazzo|embankment|dome|shop|pub/;
const REGIONAL_OTHER = /church|castello|boathouse|clubhouse/;

/** What a regional or river building of the kit is used for, or null when it is not a building with ground of its own. */
export const useOfModel = (id: string): HouseUse | null => {
  if (!/^(d-(us|gb|nl|ce|it)|b0[1236])-/.test(id)) return null;
  if (/windmill|marquee|gantry|turbine/.test(id)) return null;
  if (REGIONAL_HOME.test(id)) return 'home';
  if (REGIONAL_WORKS.test(id)) return 'works';
  if (REGIONAL_BLOCK.test(id)) return 'block';
  return REGIONAL_OTHER.test(id) ? 'other' : null;
};

const footprints: Readonly<Record<string, { readonly extentX: number; readonly extentZ: number; readonly centreX: number; readonly centreZ: number }>> = SCENERY_FOOTPRINTS;

/** The kit's own bank buildings, as boxes standing on the ground. */
export const housesOfModels = (models: readonly PlacedModel[]): GroundHouse[] =>
  models.flatMap((m): GroundHouse[] => {
    const use = useOfModel(m.id);
    const fp = footprints[m.id];
    if (use === null || !fp) return [];
    const c = Math.cos(m.rotationY);
    const s = Math.sin(m.rotationY);
    const cx = fp.centreX * m.scale;
    const cz = fp.centreZ * m.scale;
    // The model's +X lies along (cos r, -sin r), its +Z along (sin r, cos r).
    return [{ x: m.x + c * cx + s * cz, z: m.z - s * cx + c * cz, yaw: -m.rotationY, halfAlong: (fp.extentX * m.scale) / 2, halfAcross: (fp.extentZ * m.scale) / 2, use }];
  });

/** Whether (x, z) lies within `margin` metres of ground that is kept clear: everything but beds and trails. */
export const keptClear = (patches: readonly GroundPatch[]): ((x: number, z: number, margin: number) => boolean) => {
  const index = boxIndex<GroundPatch>();
  for (const p of patches) if (p.kind !== 'bed' && p.kind !== 'trail') index.add(patchBox(p), p);
  return (x, z, margin) => index.hit(x, z, margin) !== null;
};

/** Plants that would grow through a path: the kit's trees and the bank's shrubs and grasses. */
export const isGroundPlant = (id: string): boolean => /^(e\d\d|f18|f19|f21|f24|f25|f26|f35|f48)-/.test(id) || /^p\d\d-/.test(id);

/** A trunk or tuft stands this far off a way, metres. */
export const PLANT_WAY_CLEAR_M = 0.6;

/** The cars seen parked, the plain ones more often. */
export const CAR_IDS = [
  's01-car-hatch-silver', 's03-car-estate-grey', 's05-car-saloon-black', 's06-car-saloon-white', 's01-car-hatch-silver',
  's04-car-estate-blue', 's03-car-estate-grey', 's02-car-hatch-red', 's07-van-white', 's05-car-saloon-black',
] as const;

export const PARASOL_IDS = ['s11-parasol-cream', 's13-parasol-green', 's11-parasol-cream', 's12-parasol-red'] as const;

const oneOf = <T>(list: readonly [T, ...T[]], pick: number): T => list[Math.min(list.length - 1, Math.floor(pick * list.length))] ?? list[0];

const PROP_MODELS: Readonly<Record<Exclude<GroundProp['what'], 'car' | 'parasol'>, string>> = {
  bench: 'f37-park-bench', lamp: 'f38-lamp-post', bin: 'f39-litter-bin', pole: 'f41-telegraph-pole',
  fingerpost: 's08-fingerpost', 'sign-limit': 's09-sign-limit', 'sign-parking': 's10-sign-parking', terrace: 's14-terrace-deck',
};

/** The kit model a thing on the plan is drawn from. */
export const propModel = (p: Pick<GroundProp, 'what' | 'pick'>): string => {
  if (p.what === 'car') return oneOf(CAR_IDS, p.pick);
  return p.what === 'parasol' ? oneOf(PARASOL_IDS, p.pick) : PROP_MODELS[p.what];
};

/** A hedge, fence or wall tile, which gives way where a path or a drive goes through it. */
export const isGardenBoundary = (id: string): boolean => /^f5[1-4]-garden-/.test(id);

/** Whether a thing on the plan is part of a home's terrace. */
export const isTerrace = (p: Pick<GroundProp, 'what'>): boolean => p.what === 'terrace' || p.what === 'parasol';
