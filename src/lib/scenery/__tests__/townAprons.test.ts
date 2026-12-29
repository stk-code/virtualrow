import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { APRON_HALF_M, APRON_ID, APRON_MARGIN_M, PATH_LENGTH_M, WIDE_APRON_MARGIN_M, apronLift, apronScale, pathPlacement, takesApron, takesPath } from '../townAprons';
import { buildingSpecsToSceneryGlbs, extraAnchorOf, type BuildingSpec } from '../buildingKit';
import { BUILT_IN_FOOTPRINT_LOOKUP } from '../sceneryFootprints';
import { SCENERY_FOOTPRINTS } from '../sceneryFootprints.generated';

describe('townAprons (town-aprons)', () => {
  it('paves town buildings, not houses, works or churches', () => {
    expect(takesApron('d-osm-commercial-medium')).toBe(true);
    expect(takesApron('d-osm-apartments-large')).toBe(true);
    expect(takesApron('d-osm-residential-medium-gable-oriel')).toBe(true);
    expect(takesApron('d-osm-residential-large-balconies')).toBe(true);
    expect(takesApron('d-osm-house-small')).toBe(false);
    expect(takesApron('d-osm-industrial-large')).toBe(false);
    expect(takesApron('d-osm-church-large')).toBe(false);
  });

  it('stretches to the footprint plus the margin, matching the model as authored', () => {
    const fp = SCENERY_FOOTPRINTS[APRON_ID]!;
    expect(fp.extentX / 2).toBeCloseTo(APRON_HALF_M, 2);
    fc.assert(
      fc.property(fc.double({ min: 2, max: 80, noNaN: true }), fc.double({ min: 2, max: 40, noNaN: true }), (a, b) => {
        const [sx, sz] = apronScale(a, b);
        expect(sx * APRON_HALF_M).toBeCloseTo(a + APRON_MARGIN_M, 9);
        expect(sz * APRON_HALF_M).toBeCloseTo(b + APRON_MARGIN_M, 9);
      }),
    );
  });

  it('lifts each apron 2 to 6 cm, so touching neighbours do not share a plane', () => {
    const lifts = new Set<number>();
    for (let id = 0; id < 200; id += 1) {
      const l = apronLift(id);
      expect(l).toBeGreaterThanOrEqual(0.02 - 1e-9);
      expect(l).toBeLessThanOrEqual(0.06 + 1e-9);
      lifts.add(Math.round(l * 100));
    }
    expect(lifts.size).toBe(5);
  });

  it('lays one apron under each town footprint with the flag on, a row included, and none without', () => {
    const specs: BuildingSpec[] = [
      { x: 0, z: 0, halfWidth: 30, halfDepth: 3, height: 12, tagKind: 'commercial', id: 1 },
      { x: 100, z: 0, halfWidth: 5, halfDepth: 4, height: 6, tagKind: 'house', id: 2 },
    ];
    const on = buildingSpecsToSceneryGlbs(specs, BUILT_IN_FOOTPRINT_LOOKUP, { terraces: true, aprons: true });
    const aprons = on.find((g) => g.id === APRON_ID)?.instances ?? [];
    expect(aprons).toHaveLength(1);
    expect(aprons[0]!.position[0]).toBe(0);
    expect(extraAnchorOf(aprons[0]!)).toBeDefined();
    const off = buildingSpecsToSceneryGlbs(specs, BUILT_IN_FOOTPRINT_LOOKUP, { terraces: true });
    expect(off.some((g) => g.id === APRON_ID)).toBe(false);
  });

  it('reaches the wide margin beyond the walls with wide-aprons', () => {
    const [sx, sz] = apronScale(10, 6, WIDE_APRON_MARGIN_M);
    expect(sx * APRON_HALF_M).toBeCloseTo(10 + WIDE_APRON_MARGIN_M);
    expect(sz * APRON_HALF_M).toBeCloseTo(6 + WIDE_APRON_MARGIN_M);
    expect(WIDE_APRON_MARGIN_M).toBeGreaterThan(APRON_MARGIN_M);
  });

  it('gives a lone house, not a built row, a front path', () => {
    expect(takesPath('d-osm-residential-small')).toBe(true);
    expect(takesPath('d-osm-house-small-hip-porch')).toBe(true);
    expect(takesPath('d-osm-residential-small-x3-d2-porch')).toBe(false);
    expect(takesPath('d-osm-residential-medium')).toBe(false);
  });

  it('runs the path from the front wall out, toward the front', () => {
    const p = pathPlacement(4);
    expect(p.across).toBeCloseTo(-(4 + PATH_LENGTH_M / 2));
    expect(p.scaleXZ[1] * APRON_HALF_M * 2).toBeCloseTo(PATH_LENGTH_M);
  });
});
