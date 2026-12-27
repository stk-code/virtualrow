import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { WaterfrontKind, WaterfrontLand } from '../../utils/waterfronts';
import { BOLLARD_ID, LAND_DRIFTS, RAIL_ID, placeBeside, planBankPlanting } from '../bankPlanting';

const plan = (kind: WaterfrontKind, land: WaterfrontLand, density = 1) => planBankPlanting(2000, () => ({ kind, land }), density, 5);
const ids = (kind: WaterfrontKind, land: WaterfrontLand) => new Set(plan(kind, land).map((p) => p.id));

describe('planBankPlanting', () => {
  it('grows what the land is', () => {
    expect([...ids('soft', 'wood')].sort()).toEqual(['f25-bramble-scrub', 'f26-fern-clump']);
    expect(ids('soft', 'wild')).toContain('f20-reed-stand');
    expect(ids('soft', 'meadow')).toContain('f48-grass-margin-b');
    expect(plan('soft', 'park')).toEqual([]);
    expect(plan('soft', 'bare')).toEqual([]);
    expect(plan('soft', 'town')).toEqual([]);
  });
  it('fits a built edge and plants nothing on it', () => {
    expect([...ids('promenade', 'meadow')]).toEqual([RAIL_ID]);
    expect([...ids('quay', 'town')]).toEqual([BOLLARD_ID]);
    expect([...ids('harbour', 'harbour')]).toEqual([BOLLARD_ID]);
    expect(plan('timber', 'town')).toEqual([]);
  });
  it('is the same every time, stays on its bank, and thins with the tier', () => {
    expect(plan('soft', 'meadow')).toEqual(plan('soft', 'meadow'));
    fc.assert(fc.property(fc.integer({ min: 0, max: 99999 }), fc.constantFrom<WaterfrontLand>('meadow', 'wood', 'wild', 'verge', 'unknown'), (seed, land) => {
      const most = Math.max(...(LAND_DRIFTS[land] ?? []).map((d) => d.reach[1]));
      for (const p of planBankPlanting(400, () => ({ kind: 'soft', land }), 1, seed)) {
        expect(p.alongM).toBeGreaterThanOrEqual(0);
        expect(p.alongM).toBeLessThanOrEqual(400);
        expect(p.fromWaterM).toBeGreaterThan(0.5);
        expect(p.fromWaterM).toBeLessThanOrEqual(most);
      }
    }));
    expect(plan('soft', 'meadow', 0)).toEqual([]);
    expect(plan('soft', 'meadow', 0.5).length).toBeLessThan(plan('soft', 'meadow').length);
  });
  it('plants kit models that exist', () => {
    const all = new Set([RAIL_ID, BOLLARD_ID, ...Object.values(LAND_DRIFTS).flatMap((d) => d.flatMap((x) => x.mix.map(([id]) => id)))]);
    for (const id of all) expect(existsSync(resolve(__dirname, `../../../../public/assets/scenery/tier-${id[0]}/${id}.glb`))).toBe(true);
  });
});

describe('placeBeside', () => {
  // Northward is −z; the right bank is +x.
  const course = [[0, 0], [0, -100], [100, -100]] as const;
  it('stands off the course on the asked bank, facing along it', () => {
    const right = placeBeside(course, 50, 'right', 20);
    expect(right?.x).toBeCloseTo(20);
    expect(right?.z).toBeCloseTo(-50);
    expect(placeBeside(course, 50, 'left', 20)?.x).toBeCloseTo(-20);
    // The model's X axis under the yaw, along the course.
    const yaw = placeBeside(course, 150, 'right', 5)?.yaw ?? NaN;
    expect(Math.cos(yaw)).toBeCloseTo(1);
    expect(placeBeside(course, 999, 'left', 5)).toBeNull();
  });
});
