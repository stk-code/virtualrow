import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { TREE_WALL_CLEARANCE_METRES, clearTreesInBuildings } from '../treeClear';

const HOUSE = { minX: -10, maxX: 10, minZ: -4, maxZ: 4, extentX: 20, extentZ: 8, radius: 10, centreX: 0, centreZ: 0 };
const lookup = (id: string) => (id.startsWith('d') ? HOUSE : null);
/** A yaw as `mat4FromRotationY`, at the kit's millimetre scale times `sx`, `sz`. */
const at = (x: number, z: number, yaw = 0, sx = 1, sz = 1): number[] => {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const mm = 0.001;
  return [c * sx * mm, 0, -s * sx * mm, 0, 0, mm, 0, 0, s * sz * mm, 0, c * sz * mm, 0, x, 0, z, 1];
};
const clear = (tree: number[], house: number[], id = 'e04-english-oak') =>
  clearTreesInBuildings(new Map([[id, [tree]], ['d-osm-house', [house]]]), lookup).removed;

describe('tree-clear', () => {
  it('drops a tree in a house or against its wall, and keeps one a street tree\'s distance off', () => {
    expect(clear(at(3, 1), at(0, 0))).toBe(1);
    expect(clear(at(0, 4 + TREE_WALL_CLEARANCE_METRES - 0.1), at(0, 0))).toBe(1);
    expect(clear(at(0, 4 + TREE_WALL_CLEARANCE_METRES + 0.1), at(0, 0))).toBe(0);
  });

  it('follows the house\'s turn and scale', () => {
    expect(clear(at(0, 9), at(0, 0))).toBe(0);
    expect(clear(at(0, 9), at(0, 0, Math.PI / 2))).toBe(1);
    expect(clear(at(0, 9), at(0, 0, 0, 1, 2))).toBe(1);
  });

  it('leaves reeds, other models and the houses alone', () => {
    expect(clear(at(0, 0), at(0, 0), 'e11-reed-bed-clump')).toBe(0);
    expect(clear(at(0, 0), at(0, 0), 'f20-reed-stand')).toBe(0);
    const { kept } = clearTreesInBuildings(new Map([['d-osm-house', [at(0, 0)]]]), lookup);
    expect(kept.get('d-osm-house')).toHaveLength(1);
  });

  it('moving and turning the whole scene changes nothing', () => {
    const n = (r: number) => fc.double({ min: -r, max: r, noNaN: true });
    fc.assert(
      fc.property(n(16), n(16), n(500), n(500), n(3), (x, z, ox, oz, yaw) => {
        const gap = Math.hypot(Math.max(Math.abs(x) - 10, 0), Math.max(Math.abs(z) - 4, 0));
        fc.pre(Math.abs(gap - TREE_WALL_CLEARANCE_METRES) > 1e-3);
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        const tree = at(ox + c * x + s * z, oz - s * x + c * z);
        expect(clear(tree, at(ox, oz, yaw))).toBe(gap < TREE_WALL_CLEARANCE_METRES ? 1 : 0);
      }),
    );
  });
});
