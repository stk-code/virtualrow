// The OSM-building stage: its route switches reach the kit.
import { describe, expect, it } from 'vitest';
import type { BuildingSpec } from '../buildingKit';
import { placeOsmBuildings, type OsmBuildingOptions } from '../osmBuildingPlacement';

const blocks: BuildingSpec[] = Array.from({ length: 60 }, (_, i) => ({ x: i * 40, z: -60, halfWidth: 7, halfDepth: 5, height: 13, tagKind: 'residential', id: 1000 + i }));

const ids = (options: OsmBuildingOptions): Set<string> =>
  new Set(
    placeOsmBuildings({
      buildings: blocks,
      course: null,
      caps: { maxBuildingsPerKm: 1000, maxBuildingsPerSegment: 1000, maxRoofForms: 1 },
      climate: 'oceanic',
      options,
      footing: null,
      halfWidthAt: () => 30,
    }).groups.map((g) => g.id),
  );

describe('placeOsmBuildings', () => {
  it('gives some gabled blocks bay windows with `oriel-fronts`, none without', () => {
    expect(ids({ regionalRoofs: true, orielFronts: true })).toEqual(new Set(['d-osm-residential-medium-gable', 'd-osm-residential-medium-gable-oriel']));
    expect(ids({ regionalRoofs: true })).toEqual(new Set(['d-osm-residential-medium-gable']));
  });

  it('builds some commercial blocks in masonry with `masonry-commercial`, none without', () => {
    const shops = blocks.map((b) => ({ ...b, tagKind: 'commercial', halfWidth: 10, halfDepth: 7, height: 14 }));
    const placed = (masonryCommercial: boolean) =>
      new Set(
        placeOsmBuildings({
          buildings: shops,
          course: null,
          caps: { maxBuildingsPerKm: 1000, maxBuildingsPerSegment: 1000, maxRoofForms: 1 },
          climate: 'oceanic',
          options: { masonryCommercial },
          footing: null,
          halfWidthAt: () => 30,
        }).groups.map((g) => g.id),
      );
    expect(placed(true)).toEqual(new Set(['d-osm-commercial-medium', 'd-osm-commercial-medium-masonry']));
    expect(placed(false)).toEqual(new Set(['d-osm-commercial-medium']));
  });
});
