/**
 * The graphics flags (`src/lib/scene/graphicsFeatures.ts`) each engine stage
 * reads, mapped to that stage's options in one place, so `rideScene.ts`
 * only wires them (#1141).
 */

import type { GraphicsFeature, GraphicsFeatureFlags } from '../../scene/graphicsFeatures';
import type { SceneryLoaderDeps } from './assetStreaming';
import type { CoursePlacementInput } from './coursePlacement';
import type { PostFxOptions } from './postFx';
import { PUPPET_WATERLINE_Y } from '../plan/puppetRig';
import type { PuppetStyle } from '../plan/scullSurfaceUvs';
import { exposureKeyFor, gradeContrastFor } from './postFxMath';
import { taaSharpen } from './taa';

type Flags = GraphicsFeatureFlags | undefined;

const on = (flags: Flags, id: GraphicsFeature): boolean => flags?.[id] === true;

export type SceneryLoaderFeatureOptions = Pick<
  SceneryLoaderDeps,
  | 'foliageCards'
  | 'barkNatural'
  | 'rampTurf'
  | 'cardGround'
  | 'coreShade'
  | 'bakedAo'
  | 'facades'
  | 'ridges'
  | 'treeline'
  | 'woodhill'
  | 'bridgeDetail'
  | 'launchHull'
  | 'pylon'
  | 'mooredHulls'
  | 'bankPlants'
  | 'farCards'
  | 'leafPhoto'
  | 'lodBySize'
  | 'treelineFar'
  | 'treelineFarNear'
  | 'treelineRidge'
  | 'scrubFar'
  | 'lowFarTrees'
  | 'lifeLod'
  | 'buildingFar'
  | 'kitTextured'
  | 'puppet'
>;

/** The figure that rows every boat, or null for the first crews. A material proposal brings the puppet with it. */
export const puppetStyleFor = (flags: Flags): PuppetStyle | null =>
  on(flags, 'puppet-felt') ? 'felt' : on(flags, 'puppet-vinyl') ? 'vinyl' : on(flags, 'puppet-rower') ? 'wood' : null;

/** The puppet's hull lies in the water to its painted waterline; the first hull rests on it. */
export const hullSitFor = (flags: Flags): number | undefined => (puppetStyleFor(flags) === null ? undefined : -PUPPET_WATERLINE_Y);

/** What the scenery GLB loader (`assetStreaming.ts`) takes from the flags. */
export const sceneryLoaderFeatures = (flags: Flags): SceneryLoaderFeatureOptions => ({
  foliageCards: on(flags, 'foliage-cards'),
  barkNatural: on(flags, 'bark-natural'),
  rampTurf: on(flags, 'ramp-turf'),
  cardGround: on(flags, 'card-ground'),
  coreShade: on(flags, 'card-core-shade'),
  bakedAo: on(flags, 'baked-ao'),
  facades: on(flags, 'kit-facades'),
  ridges: on(flags, 'kit-ridges'),
  treeline: on(flags, 'treeline-cards') ? 'cards' : false,
  woodhill: on(flags, 'woodhill-cards') ? 'cards' : false,
  bridgeDetail: on(flags, 'kit-bridge-detail'),
  launchHull: on(flags, 'kit-launch-hull'),
  pylon: on(flags, 'kit-pylon'),
  mooredHulls: on(flags, 'kit-moored-hulls'),
  bankPlants: on(flags, 'kit-bank-plants'),
  farCards: on(flags, 'far-cards'),
  leafPhoto: on(flags, 'leaf-photo'),
  lodBySize: on(flags, 'lod-by-size'),
  treelineFar: on(flags, 'treeline-far'),
  treelineFarNear: on(flags, 'treeline-far-near'),
  treelineRidge: on(flags, 'treeline-ridge'),
  scrubFar: on(flags, 'scrub-far'),
  lowFarTrees: on(flags, 'low-far-trees'),
  lifeLod: on(flags, 'life-lod'),
  buildingFar: on(flags, 'building-far'),
  kitTextured: on(flags, 'kit-textured'),
  puppet: puppetStyleFor(flags),
});

export type CoursePlacementFeatureOptions = Pick<
  CoursePlacementInput,
  'treesOffWater' | 'kitTextured' | 'landmarkClear' | 'venueFacing' | 'drawnLake' | 'bankAshore'
>;

/** What course placement (`coursePlacement.ts`) takes from the flags; `lake-clear` hands it the drawn lake. */
export const coursePlacementFeatures = (
  flags: Flags,
  drawnLake: CoursePlacementInput['drawnLake'],
): CoursePlacementFeatureOptions => ({
  treesOffWater: on(flags, 'trees-off-water'),
  kitTextured: on(flags, 'kit-textured'),
  landmarkClear: on(flags, 'landmark-clear'),
  venueFacing: on(flags, 'venue-facing'),
  drawnLake: on(flags, 'lake-clear') ? drawnLake : undefined,
  bankAshore: on(flags, 'bank-ashore'),
});

export type PostFxFeatureOptions = Pick<
  PostFxOptions,
  'sharpen' | 'contrast' | 'exposureKey' | 'bloomQuarter' | 'meterHorizon' | 'highlightHue'
>;

/** What the post-effects chain (`postFx.ts`) takes from the flags. */
export const postFxFeatures = (flags: Flags): PostFxFeatureOptions => ({
  sharpen: taaSharpen(flags),
  contrast: gradeContrastFor(flags),
  exposureKey: exposureKeyFor(flags),
  bloomQuarter: on(flags, 'bloom-quarter'),
  meterHorizon: on(flags, 'meter-horizon'),
  highlightHue: on(flags, 'highlight-hue'),
});
