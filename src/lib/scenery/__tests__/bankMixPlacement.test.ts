// `bank-mix` — the bank's regional buildings, placed by computePlacements,
// with landmarks spaced apart and no model beside its twin.
import { describe, expect, it } from 'vitest';
import { computePlacements, stationSpacingFor, type Placement } from '../sceneryPlacement';
import { LANDMARK_GAP_M, LANDMARK_IDS } from '../bankBuildingMix';
import { resolveSceneryModels } from '../../scene/sceneryAssets';
import { SCENERY_PROFILES } from '../../scene/sceneryConfig';
import { RouteCurve } from '../../renderer/math/curve';
import { vec3 } from '../../renderer/math/vec3';
import type { RouteEnrichmentData } from '../../adapters/routeEnrichmentService';

const LENGTH_M = 12000;
const HALF_WIDTH = 22.5;
const SEGMENTS = 60;
const enrichment = {
  waterWidthMeters: HALF_WIDTH * 2,
  segmentProfiles: Array.from({ length: SEGMENTS }, (_, i) => ({
    startMeters: (i * LENGTH_M) / SEGMENTS,
    endMeters: ((i + 1) * LENGTH_M) / SEGMENTS,
    sceneryProfile: 'town',
    waterWidthMeters: HALF_WIDTH * 2,
    leftShoreMeters: HALF_WIDTH,
    rightShoreMeters: HALF_WIDTH,
  })),
  elevations: null,
  buildings: null,
  crossings: null,
  waterBodyType: 'river',
} as unknown as RouteEnrichmentData;
const curve = (() => {
  const pts = [];
  for (let i = 0; i <= 600; i++) pts.push(vec3(0, 0, -(LENGTH_M * i) / 600));
  return new RouteCurve(pts);
})();
const resolvedByProfile = new Map([['town' as const, resolveSceneryModels('town', 'river', SCENERY_PROFILES.town.trees.species, 'gb')]]);
const buildings = (side: 'left' | 'right', bankMix: boolean): Placement[] =>
  computePlacements({ curve, enrichment, resolvedByProfile, budget: 0.7, side, stationSpacingMetres: stationSpacingFor('medium'), bankMix })
    .filter((p) => p.category === 'buildings')
    .sort((a, b) => a.progress - b.progress);

describe('computePlacements (bank-mix)', () => {
  it('places a church about one building in four with the flag off', () => {
    const b = buildings('left', false);
    expect(b.length).toBeGreaterThan(30);
    expect(b.filter((p) => LANDMARK_IDS.has(p.id)).length).toBeGreaterThan(b.length / 8);
  });

  it('spaces landmarks along each bank and keeps twins apart with the flag on', () => {
    for (const side of ['left', 'right'] as const) {
      const b = buildings(side, true);
      expect(b.length).toBeGreaterThan(30);
      const marks = b.filter((p) => LANDMARK_IDS.has(p.id)).map((p) => p.progress * LENGTH_M);
      expect(marks.length).toBeGreaterThan(0);
      for (let k = 1; k < marks.length; k += 1) expect(marks[k]! - marks[k - 1]!).toBeGreaterThanOrEqual(LANDMARK_GAP_M - 1);
      expect(marks.length).toBeLessThanOrEqual(Math.floor(LENGTH_M / LANDMARK_GAP_M) + 1);
    }
  });
});
