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

  it('gives some gabled blocks a cross-gable with `house-crossgables`, never an oriel one', () => {
    expect(ids({ regionalRoofs: true, houseCrossgables: true })).toEqual(new Set(['d-osm-residential-medium-gable', 'd-osm-residential-medium-gable-cross']));
    expect(ids({ regionalRoofs: true, orielFronts: true, houseCrossgables: true })).toEqual(
      new Set(['d-osm-residential-medium-gable', 'd-osm-residential-medium-gable-oriel', 'd-osm-residential-medium-gable-cross']),
    );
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

  it('steps back the top storey of some flat large blocks with `block-setbacks`, never a pitched one', () => {
    const large = blocks.map((b) => ({ ...b, halfWidth: 9, halfDepth: 7, height: 24 }));
    const placed = (climate: 'na-east' | 'continental', blockSetbacks: boolean) =>
      new Set(
        placeOsmBuildings({
          buildings: large,
          course: null,
          caps: { maxBuildingsPerKm: 1000, maxBuildingsPerSegment: 1000, maxRoofForms: 3 },
          climate,
          options: { regionalRoofs: true, blockSetbacks },
          footing: null,
          halfWidthAt: () => 30,
        }).groups.map((g) => g.id),
      );
    expect(placed('na-east', true)).toEqual(new Set(['d-osm-residential-large', 'd-osm-residential-large-setback']));
    expect(placed('na-east', false)).toEqual(new Set(['d-osm-residential-large']));
    expect([...placed('continental', true)].filter((id) => id.endsWith('-setback') && id !== 'd-osm-residential-large-setback')).toEqual([]);
  });

  it('gives some plain flat large blocks balconies with `block-balconies`, never a set-back one', () => {
    const large = blocks.map((b) => ({ ...b, halfWidth: 9, halfDepth: 7, height: 24 }));
    const placed = (blockSetbacks: boolean) =>
      new Set(
        placeOsmBuildings({
          buildings: large,
          course: null,
          caps: { maxBuildingsPerKm: 1000, maxBuildingsPerSegment: 1000, maxRoofForms: 3 },
          climate: 'na-east',
          options: { regionalRoofs: true, blockSetbacks, blockBalconies: true },
          footing: null,
          halfWidthAt: () => 30,
        }).groups.map((g) => g.id),
      );
    expect(placed(false)).toEqual(new Set(['d-osm-residential-large', 'd-osm-residential-large-balconies']));
    expect(placed(true)).toEqual(new Set(['d-osm-residential-large', 'd-osm-residential-large-setback', 'd-osm-residential-large-balconies']));
  });

  it('turns some plain flat large blocks into ribbon slabs with `block-ribbons`, never a balcony one', () => {
    const large = blocks.map((b) => ({ ...b, halfWidth: 9, halfDepth: 7, height: 24 }));
    const ids = (blockBalconies: boolean) =>
      placeOsmBuildings({
        buildings: large,
        course: null,
        caps: { maxBuildingsPerKm: 1000, maxBuildingsPerSegment: 1000, maxRoofForms: 3 },
        climate: 'na-east',
        options: { regionalRoofs: true, blockBalconies, blockRibbons: true },
        footing: null,
        halfWidthAt: () => 30,
      }).groups.map((g) => g.id);
    expect(new Set(ids(false))).toEqual(new Set(['d-osm-residential-large', 'd-osm-residential-large-ribbons']));
    expect(new Set(ids(true))).toEqual(new Set(['d-osm-residential-large', 'd-osm-residential-large-balconies', 'd-osm-residential-large-ribbons']));
  });

  it('gives the copies of a repeated row their own heights with `row-variety`', () => {
    const rows = blocks.map((b) => ({ ...b, halfWidth: 30, halfDepth: 3, height: 12, tagKind: 'commercial' }));
    const heights = (rowVariety: boolean) =>
      new Set(
        placeOsmBuildings({
          buildings: rows,
          course: null,
          caps: { maxBuildingsPerKm: 1000, maxBuildingsPerSegment: 1000, maxRoofForms: 3 },
          climate: 'na-east',
          options: { osmTerraces: true, rowVariety },
          footing: null,
          halfWidthAt: () => 30,
        }).groups.flatMap((g) => g.instances.map((i) => i.scaleY ?? 1)),
      ).size;
    expect(heights(true)).toBeGreaterThan(heights(false));
  });
});
