import { describe, expect, it } from 'vitest';
import { GRAPHICS_FEATURES, applyGraphicsFeatureSpec, formatGraphicsFeatureSpec, LOW_BUILDING_FLAGS, MEDIUM_BUILDING_FLAGS, graphicsFeaturesForTier, resolveGraphicsFeatures } from '../lib/scene/graphicsFeatures';

describe('low-buildings (graphicsFeatures)', () => {
  it('is off by default on basic and low (medium has the larger set)', () => {
    for (const tier of ['basic', 'low'] as const) {
      expect(graphicsFeaturesForTier(tier)['low-buildings']).toBe(false);
      for (const id of LOW_BUILDING_FLAGS) expect(graphicsFeaturesForTier(tier)[id]).toBe(false);
    }
  });

  it('turns only colours and placement fixes on at low: no detail model, no extra instance', () => {
    const { flags } = resolveGraphicsFeatures({ tier: 'low', url: 'low-buildings', debugTools: true });
    for (const id of LOW_BUILDING_FLAGS) expect(flags[id]).toBe(true);
    for (const id of ['house-porches', 'house-balconies', 'half-timber', 'osm-terraces', 'town-aprons', 'roof-clutter', 'window-detail', 'shop-fronts'] as const) expect(flags[id]).toBe(false);
  });

  it('is a subset of the medium set, of ready flags, each once', () => {
    expect(new Set(LOW_BUILDING_FLAGS).size).toBe(LOW_BUILDING_FLAGS.length);
    for (const id of LOW_BUILDING_FLAGS) {
      expect(GRAPHICS_FEATURES[id].status).toBe('ready');
      expect(MEDIUM_BUILDING_FLAGS).toContain(id);
    }
  });

  it('a stored canonical spec keeps a member off under low-buildings', () => {
    const { flags } = resolveGraphicsFeatures({ tier: 'low', url: 'low-buildings,-brick-tones', debugTools: true });
    const again = applyGraphicsFeatureSpec(graphicsFeaturesForTier('ultra'), formatGraphicsFeatureSpec(flags)).flags;
    expect(again).toEqual(flags);
    expect(again['brick-tones']).toBe(false);
  });
});

describe('low-buildings reads the tags', () => {
  it('names bundle-tag-kinds, or regional-architecture finds no institution to build in masonry', () => {
    expect(LOW_BUILDING_FLAGS).toContain('bundle-tag-kinds');
    expect(LOW_BUILDING_FLAGS).toContain('regional-architecture');
  });
});

describe('medium-buildings takes the regional architecture', () => {
  it('names regional-architecture and lone-aprons', () => {
    expect(MEDIUM_BUILDING_FLAGS).toContain('regional-architecture');
    expect(MEDIUM_BUILDING_FLAGS).toContain('lone-aprons');
  });
});
