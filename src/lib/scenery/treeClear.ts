/**
 * `tree-clear` — no tree grows through a house. The ground trees keep clear of
 * the course furniture (`foliagePlan.ts`), but the kit trees and the drawn
 * buildings come from separate plans, and where both chose a spot the trunk
 * ended halfway up a wall. Under the flag a tree whose trunk stands in a
 * building, or closer to its wall than {@link TREE_WALL_CLEARANCE_METRES}, is
 * not drawn. Pure.
 */
import type { SceneryModelFootprint } from '../utils/sceneryManifest';
import type { FootprintLookup } from './sceneryFootprints';

/** Trunk to wall, metres: a street tree stands about this far off. */
export const TREE_WALL_CLEARANCE_METRES = 2.5;

const CELL_METRES = 40;
/** The kit is modelled in millimetres and placed at 0.001; its footprints are in metres. */
const MODEL_UNITS_PER_METRE = 1000;
/** The kit's trees (`e01`…), not the reeds or the scrub, which may lean on a wall. */
const TREE_ID = /^e\d\d-(?!reed|alder-scrub)/;
/** The OSM building kit and the authored houses. */
const BUILDING_ID = /^d(-osm-|\d\d-)/;

type Mat = ArrayLike<number>;
interface Wall {
  readonly m: Mat;
  readonly f: SceneryModelFootprint;
}

/** Metres from (x, z) to the building's footprint rectangle, 0 inside it. */
const wallDistance = ({ m, f }: Wall, x: number, z: number): number => {
  const dx = x - m[12]!;
  const dz = z - m[14]!;
  const kx = Math.hypot(m[0]!, m[2]!);
  const kz = Math.hypot(m[8]!, m[10]!);
  const sx = kx * MODEL_UNITS_PER_METRE;
  const sz = kz * MODEL_UNITS_PER_METRE;
  if (!(sx > 0) || !(sz > 0)) return Infinity;
  const along = (dx * m[0]! + dz * m[2]!) / kx;
  const across = (dx * m[8]! + dz * m[10]!) / kz;
  const outside = (v: number, lo: number, hi: number): number => Math.max(lo - v, 0, v - hi);
  return Math.hypot(outside(along, f.minX * sx, f.maxX * sx), outside(across, f.minZ * sz, f.maxZ * sz));
};

/** The groups without the trees that stand in or against a building, and how many went. The input is not changed. */
export const clearTreesInBuildings = <M extends Mat>(
  groups: ReadonlyMap<string, readonly M[]>,
  lookup: FootprintLookup,
  clearance = TREE_WALL_CLEARANCE_METRES,
): { kept: Map<string, M[]>; removed: number } => {
  const grid = new Map<string, Wall[]>();
  const cell = (v: number): number => Math.floor(v / CELL_METRES);
  for (const [id, mats] of groups) {
    const f = BUILDING_ID.test(id) ? lookup(id) : null;
    if (!f) continue;
    for (const m of mats) {
      const scale = Math.max(Math.hypot(m[0]!, m[2]!), Math.hypot(m[8]!, m[10]!)) * MODEL_UNITS_PER_METRE;
      const reach = Math.hypot(Math.max(-f.minX, f.maxX), Math.max(-f.minZ, f.maxZ)) * scale + clearance;
      for (let i = cell(m[12]! - reach); i <= cell(m[12]! + reach); i += 1) {
        for (let k = cell(m[14]! - reach); k <= cell(m[14]! + reach); k += 1) {
          const key = `${i},${k}`;
          const walls = grid.get(key);
          if (walls) walls.push({ m, f });
          else grid.set(key, [{ m, f }]);
        }
      }
    }
  }
  const kept = new Map<string, M[]>();
  let removed = 0;
  for (const [id, mats] of groups) {
    const left = TREE_ID.test(id)
      ? mats.filter((m) => !(grid.get(`${cell(m[12]!)},${cell(m[14]!)}`) ?? []).some((w) => wallDistance(w, m[12]!, m[14]!) < clearance))
      : [...mats];
    removed += mats.length - left.length;
    kept.set(id, left);
  }
  return { kept, removed };
};
