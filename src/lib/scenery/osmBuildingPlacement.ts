/**
 * #890 FR3 — the map's buildings as kit models: which make it on screen
 * (the visibility rank or the segment cap), how each looks (terraces,
 * regional style and roofs, variety), where each stands (`bank-footing`),
 * and the garden boundaries around the homes. Moved out of the course
 * layout (`src/lib/ui/sceneryRoute.ts`) as one stage with its own inputs.
 */

import type { StandsOn } from './terrainStanding';
import { HALF_TIMBER_CLIMATES } from './halfTimber';
import { NARROW_ROW_CLIMATES } from './narrowRows';
import { VERANDA_CLIMATES } from './lowVerandas';
import { STEPPED_CLIMATES } from './steppedGables';
import { APRON_ID, hasNeighbour } from './townAprons';
import { RUSTIC_CLIMATES } from './rusticBases';
import { FIRE_ESCAPE_CLIMATES } from './fireEscapes';
import { GALLERY_CLIMATES } from './courtyardGalleries';
import { DECKER_CLIMATES } from './tripleDeckers';
import type { ScenePoint } from '../adapters/landscapeService';
import { ROUTE_SEGMENT_LENGTH_METERS } from '../adapters/routeEnrichmentService';
import type { SceneryGlbGroup } from '../ui/sceneryRoute';
import {
  REPEAT_NEAR_METRES,
  REPEAT_FAR_METRES,
  applyMaxBuildingsPerSegment,
  buildingSpecsToSceneryGlbs,
  extraAnchorOf,
  courseDistance,
  courseNearestWithin,
  rankBuildingsByVisibility,
  type BuildingSpec,
} from './buildingKit';
import { isGardenHome, planGardenBoundaries, type GardenBoundary } from './gardenBoundaries';
import { CONTINENTAL_PASTEL_WALLS, NORTH_GERMAN_STYLE, buildingStyleFor, type BuildingRegion } from './regionalBuildings';
import { regionalGatesFor, type RegionalGate } from './regionalGates';
import { BUILT_IN_FOOTPRINT_LOOKUP, footprintRadiusFor } from './sceneryFootprints';
import type { TreeClimate } from './treeClimate';

/** The route options this stage reads; every one is an on/off switch. */
export interface OsmBuildingOptions {
  readonly osmTerraces?: boolean | undefined;
  readonly terracesNear?: boolean | undefined;
  readonly regionalBuildings?: boolean | undefined;
  readonly regionalRoofs?: boolean | undefined;
  readonly orielFronts?: boolean | undefined;
  readonly houseCrossgables?: boolean | undefined;
  readonly masonryCommercial?: boolean | undefined;
  readonly blockSetbacks?: boolean | undefined;
  readonly blockBalconies?: boolean | undefined;
  readonly blockRibbons?: boolean | undefined;
  readonly houseBalconies?: boolean | undefined;
  readonly balconFilant?: boolean | undefined;
  readonly dormerBalconies?: boolean | undefined;
  readonly lowBowFronts?: boolean | undefined;
  readonly narrowFronts?: boolean | undefined;
  readonly largePerimeter?: boolean | undefined;
  readonly smallPerimeter?: boolean | undefined;
  readonly oneStoreyShops?: boolean | undefined;
  readonly blockFacades?: boolean | undefined;
  readonly houseArcades?: boolean | undefined;
  readonly lowVerandas?: boolean | undefined;
  readonly masonryFronts?: boolean | undefined;
  readonly mansardTowers?: boolean | undefined;
  readonly loftFronts?: boolean | undefined;
  readonly wideAprons?: boolean | undefined;
  readonly houseTurrets?: boolean | undefined;
  readonly steppedGables?: boolean | undefined;
  readonly terraceTiling?: boolean | undefined;
  readonly loneAprons?: boolean | undefined;
  readonly apartmentVariants?: boolean | undefined;
  readonly tiledRoofs?: boolean | undefined;
  readonly rowDormers?: boolean | undefined;
  readonly repeatFar?: boolean | undefined;
  readonly terraceTurnFit?: boolean | undefined;
  readonly mansardGables?: boolean | undefined;
  readonly perimeterReach?: boolean | undefined;
  readonly outbuildings?: boolean | undefined;
  readonly industrialMills?: boolean | undefined;
  readonly corniceFronts?: boolean | undefined;
  readonly tilingReach?: boolean | undefined;
  readonly eaveHeights?: boolean | undefined;
  readonly outbuildingRows?: boolean | undefined;
  readonly narrowRows?: boolean | undefined;
  readonly pastelFronts?: boolean | undefined;
  /** `north-german-fronts` — white render and red clinker on the north German plain (`regionalBuildings.ts`). */
  readonly northGermanFronts?: boolean | undefined;
  /** `regional-architecture` — the buildings read {@link OsmBuildingPlacementInput.buildingRegion}, not the tree climate. */
  readonly regionalArchitecture?: boolean | undefined;
  readonly shopWalls?: boolean | undefined;
  readonly rowUnique?: boolean | undefined;
  readonly moreDormers?: boolean | undefined;
  readonly turretCorners?: boolean | undefined;
  readonly blockRisalit?: boolean | undefined;
  readonly frontsToWater?: boolean | undefined;
  readonly pitchedBlocks?: boolean | undefined;
  readonly porchShutters?: boolean | undefined;
  readonly shopFronts?: boolean | undefined;
  readonly blockShops?: boolean | undefined;
  readonly shopVariants?: boolean | undefined;
  readonly commercialLofts?: boolean | undefined;
  readonly housePorches?: boolean | undefined;
  readonly houseShops?: boolean | undefined;
  readonly houseShutters?: boolean | undefined;
  readonly industrialVariants?: boolean | undefined;
  readonly halfTimber?: boolean | undefined;
  readonly tripleDeckers?: boolean | undefined;
  readonly cornerTurrets?: boolean | undefined;
  readonly ironBalconies?: boolean | undefined;
  readonly roofGardens?: boolean | undefined;
  readonly rusticBases?: boolean | undefined;
  readonly fireEscapes?: boolean | undefined;
  readonly courtyardGalleries?: boolean | undefined;
  readonly blockOriels?: boolean | undefined;
  readonly houseDormers?: boolean | undefined;
  readonly storeyFit?: boolean | undefined;
  readonly rowVariety?: boolean | undefined;
  readonly roofClutter?: boolean | undefined;
  readonly townAprons?: boolean | undefined;
  readonly buildingVariety?: boolean | undefined;
  readonly bankFooting?: boolean | undefined;
  readonly gardenBoundaries?: boolean | undefined;
  readonly houseGrounds?: boolean | undefined;
}

export interface OsmBuildingPlacementInput {
  readonly buildings: readonly BuildingSpec[];
  /** The course in scene XZ; null without one (the segment cap decides then). */
  readonly course: readonly ScenePoint[] | null;
  readonly caps: {
    readonly maxBuildingsPerKm: number;
    readonly maxBuildingsPerSegment: number;
    readonly maxRoofForms: number;
  };
  /** The course's climate, for the regional style, roofs and garden boundaries. */
  readonly climate: TreeClimate;
  /** The course lies on the north German plain (`isNorthGermanPlain`), for `north-german-fronts`. */
  readonly northGermanPlain?: boolean | undefined;
  /**
   * `regional-architecture` — the buildings-only region (`resolveBuildingRegion`): its climate
   * stands in for `climate` in every building decision, its style over the climate's.
   */
  readonly buildingRegion?: BuildingRegion | undefined;
  readonly options: OsmBuildingOptions;
  /** The drawn bank's height under (x, z) for a footprint of `reach` metres; null without a course. */
  readonly footing: ((x: number, z: number, reach?: number) => number) | null;
  /** The water's half-width at `along` metres on `side`. */
  readonly halfWidthAt: (along: number, side: 'left' | 'right') => number;
}

export interface OsmBuildingPlacement {
  /** The kit groups, in scene metres (not yet model units). */
  readonly groups: readonly SceneryGlbGroup[];
  /** The buildings that made it on screen, for the ground round them. */
  readonly kept: readonly BuildingSpec[];
  /** Hedges, fences and walls around the homes, each with the ground under it. */
  readonly gardens: ReadonlyArray<GardenBoundary & { readonly y: number }>;
}

export const placeOsmBuildings = (input: OsmBuildingPlacementInput): OsmBuildingPlacement => {
  const { buildings, course, caps, options, footing } = input;
  // `regional-architecture` — the region the buildings read (its `subArea` for the gates), and its climate.
  const region = options.regionalArchitecture === true ? input.buildingRegion : undefined;
  const climate = region?.climate ?? input.climate;
  // `regional-architecture` — which modules the region builds (`regionalGates.ts`); null keeps every one.
  const gates = region ? regionalGatesFor(region, input.northGermanPlain === true) : null;
  const allowed = (gate: RegionalGate): boolean => gates === null || gates[gate];
  const kept = course
    ? rankBuildingsByVisibility(buildings, course, caps.maxBuildingsPerKm)
    : applyMaxBuildingsPerSegment(buildings, caps.maxBuildingsPerSegment, ROUTE_SEGMENT_LENGTH_METERS);
  const nearCourse = options.terracesNear === true && course ? courseDistance(course) : null;
  const kitGroups = buildingSpecsToSceneryGlbs(kept, BUILT_IN_FOOTPRINT_LOOKUP, {
    terraces: options.osmTerraces === true,
    style:
      options.regionalBuildings !== true
        ? null
        : region?.style
          ? region.style
          : options.northGermanFronts === true && input.northGermanPlain === true && climate === 'continental'
          ? NORTH_GERMAN_STYLE
          : options.pastelFronts === true && climate === 'continental'
          ? { walls: CONTINENTAL_PASTEL_WALLS, roofs: buildingStyleFor(climate, region !== undefined)?.roofs ?? [] }
          : buildingStyleFor(climate, region !== undefined),
    variety: options.buildingVariety === true,
    ...(options.frontsToWater === true && course ? { waterFacing: courseNearestWithin(course) } : {}),
    ...(nearCourse ? { repeatNear: (x: number, z: number) => nearCourse(x, z) <= (options.repeatFar === true ? REPEAT_FAR_METRES : REPEAT_NEAR_METRES) } : {}),
    roofs: options.regionalRoofs === true ? climate : null,
    roofForms: caps.maxRoofForms,
    oriels: options.orielFronts === true && allowed('oriels'),
    crossGables: options.houseCrossgables === true && allowed('crossGables'),
    masonryCommercial: options.masonryCommercial === true,
    setbacks: options.blockSetbacks === true,
    balconies: options.blockBalconies === true,
    ribbons: options.blockRibbons === true,
    houseBalconies: options.houseBalconies === true && allowed('houseBalconies'),
    balconFilant: options.balconFilant === true && allowed('balconFilant'),
    dormerBalconies: options.dormerBalconies === true && allowed('dormerBalconies'),
    lowBowFronts: options.lowBowFronts === true && allowed('lowBowFronts'),
    narrowFronts: options.narrowFronts === true,
    largePerimeter: options.largePerimeter === true,
    smallPerimeter: options.smallPerimeter === true,
    oneStoreyShops: options.oneStoreyShops === true,
    blockFacades: options.blockFacades === true,
    houseArcades: options.houseArcades === true && allowed('houseArcades'),
    lowVerandas: options.lowVerandas === true && (gates ? gates.lowVerandas : VERANDA_CLIMATES.has(climate)),
    masonryFronts: options.masonryFronts === true,
    mansardTowers: options.mansardTowers === true && allowed('mansardTowers'),
    loftFronts: options.loftFronts === true && allowed('loftFronts'),
    wideAprons: options.wideAprons === true,
    houseTurrets: options.houseTurrets === true,
    steppedGables: options.steppedGables === true && (gates ? gates.steppedGables : STEPPED_CLIMATES.has(climate)),
    terraceTiling: options.terraceTiling === true,
    apartmentVariants: options.apartmentVariants === true,
    tiledRoofs: options.tiledRoofs === true,
    rowDormers: options.rowDormers === true,
    terraceTurnFit: options.terraceTurnFit === true,
    mansardGables: options.mansardGables === true,
    perimeterReach: options.perimeterReach === true,
    outbuildings: options.outbuildings === true,
    industrialMills: options.industrialMills === true && allowed('industrialMills'),
    corniceFronts: options.corniceFronts === true,
    tilingReach: options.tilingReach === true,
    eaveHeights: options.eaveHeights === true,
    outbuildingRows: options.outbuildingRows === true,
    narrowRows: options.narrowRows === true && NARROW_ROW_CLIMATES.has(climate),
    shopWalls: options.shopWalls === true,
    rowUnique: options.rowUnique === true,
    moreDormers: options.moreDormers === true,
    turretCorners: options.turretCorners === true,
    blockRisalit: options.blockRisalit === true,
    pitchedBlocks: options.pitchedBlocks === true,
    porchShutters: options.porchShutters === true && allowed('porchShutters'),
    shopFronts: options.shopFronts === true,
    blockShops: options.blockShops === true,
    shopVariants: options.shopVariants === true,
    commercialLofts: options.commercialLofts === true && allowed('commercialLofts'),
    housePorches: options.housePorches === true && allowed('housePorches'),
    houseShops: options.houseShops === true,
    houseShutters: options.houseShutters === true && allowed('houseShutters'),
    industrialVariants: options.industrialVariants === true,
    halfTimber: options.halfTimber === true && (gates ? gates.halfTimber : HALF_TIMBER_CLIMATES.has(climate)),
    tripleDeckers: options.tripleDeckers === true && DECKER_CLIMATES.has(climate),
    cornerTurrets: options.cornerTurrets === true,
    ironBalconies: options.ironBalconies === true,
    roofGardens: options.roofGardens === true,
    rusticBases: options.rusticBases === true && (gates ? gates.rusticBases : RUSTIC_CLIMATES.has(climate)),
    fireEscapes: options.fireEscapes === true && FIRE_ESCAPE_CLIMATES.has(climate),
    courtyardGalleries: options.courtyardGalleries === true && (gates ? gates.courtyardGalleries : GALLERY_CLIMATES.has(climate)),
    blockOriels: options.blockOriels === true && allowed('blockOriels'),
    houseDormers: options.houseDormers === true && allowed('houseDormers'),
    storeyFit: options.storeyFit === true,
    rowVariety: options.rowVariety === true,
    roofClutter: options.roofClutter === true,
    aprons: options.townAprons === true,
    institutions: options.regionalArchitecture === true ? climate : null,
    // `regional-architecture` — the region's shares, lists and roof forms for the modules switched on.
    ...(gates ? { regional: gates } : {}),
  });
  // A roof piece or apron carries its building's centre and reach, so a
  // clearance that drops the building drops it too (no plant left in the air),
  // and (`terrain-heightmap`) what it stands on and how far over its foot, so
  // the terrain lifts it with its building and not to its own spot's ground.
  const anchorAtOf = (anchor: NonNullable<ReturnType<typeof extraAnchorOf>>): [number, number, number] => [
    anchor.x,
    anchor.z,
    footprintRadiusFor(anchor.baseId, BUILT_IN_FOOTPRINT_LOOKUP) * anchor.scaleMax,
  ];
  const anchoredOf = (anchor: NonNullable<ReturnType<typeof extraAnchorOf>>, overM: number): { anchorAt: [number, number, number]; standsOn: StandsOn } => {
    const anchorAt = anchorAtOf(anchor);
    return { anchorAt, standsOn: { x: anchorAt[0], z: anchorAt[1], radius: anchorAt[2], overM } };
  };
  // `bank-footing` — a building on the drawn bank stands on it, not 0 m under its rise.
  const footed = kitGroups.map((group) => {
    if (options.bankFooting !== true || !footing) {
      return {
        ...group,
        instances: group.instances.map((i) => {
          const anchor = extraAnchorOf(i);
          return anchor ? { ...i, ...anchoredOf(anchor, i.position[1]) } : i;
        }),
      };
    }
    const reach = footprintRadiusFor(group.id, BUILT_IN_FOOTPRINT_LOOKUP);
    return {
      ...group,
      instances: group.instances.map((i) => {
        const [x, lift, z] = i.position;
        // `roof-clutter` — a roof piece stands on its building's footing, at its deck.
        const anchor = extraAnchorOf(i);
        const ground = anchor
          ? footing(anchor.x, anchor.z, footprintRadiusFor(anchor.baseId, BUILT_IN_FOOTPRINT_LOOKUP) * anchor.scaleMax)
          : footing(x, z, reach * Math.max(...(i.scaleXZ ?? [1, 1])));
        const position: [number, number, number] = [x, ground + (anchor ? lift : 0), z];
        return { ...i, position, ...(anchor ? anchoredOf(anchor, lift) : {}) };
      }),
    };
  });
  // `lone-aprons` — a town apron only where another building stands near its own.
  const groups = options.loneAprons === true ? dropLoneAprons(footed) : footed;
  if (options.gardenBoundaries !== true || !course) return { groups, kept, gardens: [] };
  const homes = kitGroups
    .filter((g) => isGardenHome(g.id))
    .flatMap((g) => {
      const radius = footprintRadiusFor(g.id, BUILT_IN_FOOTPRINT_LOOKUP);
      return g.instances.map((i) => ({ x: i.position[0], z: i.position[2], reach: radius * Math.max(...(i.scaleXZ ?? [1, 1])) }));
    });
  // On the drawn bank (`bankFootingAt`), as the bank props stand.
  const gardens = planGardenBoundaries({
    homes,
    course,
    halfWidthAt: input.halfWidthAt,
    climate,
    enclose: options.houseGrounds === true,
    ...(gates ? { weights: gates.gardenWeights } : {}),
  }).map((b) => ({
    ...b,
    y: footing ? footing(b.x, b.z) : 0,
  }));
  return { groups, kept, gardens };
};

/** `lone-aprons` — drop the aprons whose building has no other building near it. */
const dropLoneAprons = <G extends { readonly id: string; readonly instances: readonly { readonly position: readonly [number, number, number]; readonly scaleXZ?: readonly [number, number] | undefined; readonly anchorAt?: readonly [number, number, number] | undefined }[] }>(
  groups: readonly G[],
): G[] => {
  const buildings = groups.flatMap((g) => {
    const radius = footprintRadiusFor(g.id, BUILT_IN_FOOTPRINT_LOOKUP);
    return g.instances.filter((i) => !i.anchorAt).map((i) => ({ x: i.position[0], z: i.position[2], r: radius * Math.max(...(i.scaleXZ ?? [1, 1])) }));
  });
  return groups.map((g) => {
    if (g.id !== APRON_ID) return g;
    const owners = g.instances.map((i) => (i.anchorAt ? { x: i.anchorAt[0], z: i.anchorAt[1], r: i.anchorAt[2] } : { x: i.position[0], z: i.position[2], r: 0 }));
    const near = hasNeighbour(owners, buildings);
    return { ...g, instances: g.instances.filter((_, k) => near[k]) };
  });
};
