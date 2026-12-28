import { describe, expect, it } from 'vitest';
import type { WaterRoute } from '../lib/types/index';
import type { RouteEnrichmentData } from '../lib/adapters/routeEnrichmentService';
import { createFallbackRouteEnrichment } from '../lib/adapters/routeEnrichmentService';
import { toEngineRoute, type EngineRouteOptions } from '../lib/ui/sceneryRoute';
import { placeOsmBuildings } from '../lib/scenery/osmBuildingPlacement';
import { tierCapsFor } from '../lib/renderer/engine/tierCaps';
import { sceneryFolderFor } from '../lib/renderer/engine/sceneryFolder';
import { DETAIL_DRAW_METRES, sceneryDrawDistanceFor } from '../lib/renderer/plan/sceneryDrawDistance';
import { packWay } from '../lib/utils/groundWays';
import { CAR_IDS } from '../lib/scenery/routeGround';

const route = {
  id: 'ground', name: 'Ground', description: '', distance: 2, difficulty: 'easy', location: '', elevationGain: 0, estimatedTime: 10,
  tags: ['river'], createdAt: new Date(0),
  coordinates: Array.from({ length: 21 }, (_, i) => ({ lat: 0, lng: i * 0.0009 })),
} as unknown as WaterRoute;
const enrichment: RouteEnrichmentData = {
  ...createFallbackRouteEnrichment(route),
  groundWays: [{ kind: 'foot', hard: true, d: packWay([[0, 90], [1900, 90]]) }, { kind: 'lane', hard: true, d: packWay([[0, 110], [1900, 110]]) }],
};
const scene = (options: EngineRouteOptions) => toEngineRoute(route, enrichment, 'medium', null, { bankPaths: true, bankMix: true, ...options })!;

describe('the ground plan on the engine route', () => {
  it('lays nothing until a flag asks for it', () => {
    expect(scene({}).groundPatches).toBeUndefined();
  });

  it('draws the mapped ways with mapped-ways', () => {
    const kinds = new Set(scene({ mappedWays: true }).groundPatches?.map((p) => p.kind));
    expect(kinds).toEqual(new Set(['path', 'asphalt']));
  });

  it('stands furniture and cars only with way-furniture', () => {
    const ids = (options: EngineRouteOptions) => (scene(options).sceneryGlbs ?? []).map((g) => String(g.id));
    expect(ids({ mappedWays: true, houseGrounds: true }).some((id) => /^s(0\d|10)-/.test(id))).toBe(false);
    expect(ids({ mappedWays: true, houseGrounds: true, wayFurniture: true }).some((id) => /^(s0\d|f41)-/.test(id))).toBe(true);
  });
});

describe('placeOsmBuildings', () => {
  it('names the buildings it kept, for the ground round them', () => {
    const building = (x: number) => ({ id: `b${x}`, x, z: 60, y: 0, halfWidth: 5, halfDepth: 4, height: 6, yaw: 0, tagKind: 'house' });
    const placed = placeOsmBuildings({
      buildings: [100, 200, 300].map(building) as never,
      course: [[0, 0], [1000, 0]],
      caps: tierCapsFor('medium'),
      climate: 'oceanic',
      options: {},
      footing: null,
      halfWidthAt: () => 20,
    });
    expect(placed.kept.map((b) => b.x).sort()).toEqual([100, 200, 300]);
  });
});

describe('the street kit (tier-s)', () => {
  it('is served from its own folder and fades out as ground detail does', () => {
    for (const id of [...CAR_IDS, 's08-fingerpost', 's10-sign-parking', 's15-shrub-border']) {
      expect(sceneryFolderFor(id)).toBe('tier-s');
      expect(sceneryDrawDistanceFor(id)).toBe(DETAIL_DRAW_METRES);
    }
  });
});
