/**
 * `curtain-wall` (docs/graphics-roadmap.md) — a tower's glass in its grid.
 *
 * A glass tower's face is one glazing quad many storeys tall. `window-
 * detail` gives up on a pane over 60 by 30 m (and a tall one reads as a
 * single window anyway), so a tower showed as a slab of flat dark glass
 * with no floors, no mullions, no rooms. Real curtain walls are a grid: a
 * mullion every metre and a half, an opaque spandrel panel at each floor,
 * and behind each light its own room, blind or reflection. Here a glazing
 * quad taller than `minH` is cut into cells of about `cellW` by `storeyM`
 * and each cell runs the pane path as a pane of its own (frame, room,
 * curtains), its hash from its cell. The cell's foot, `spandrelM` up, is
 * the opaque panel. Pure; `CURTAIN_WALL_WGSL` is the same.
 */

export const CURTAIN = {
  /** A glazing quad taller than this (m) is a curtain wall. */
  minH: 4.8,
  cellW: 1.6,
  storeyM: 3.6,
  spandrelM: 0.85,
  spandrel: [0.16, 0.18, 0.2] as const,
  /** The spandrel's reflection kept (it is glass over a dark panel). */
  spandrelReflect: 0.55,
} as const;

/**
 * The cell holding pane point (`x`, `y`) of a `W` by `H` quad (m):
 * `[x, y, cellW, cellH, column, storey]`, x/y within the cell.
 */
export const curtainCell = (x: number, y: number, W: number, H: number): [number, number, number, number, number, number] => {
  const cw = W / Math.max(1, Math.round(W / CURTAIN.cellW));
  const ch = H / Math.max(1, Math.round(H / CURTAIN.storeyM));
  const ix = Math.min(Math.floor(x / cw), Math.max(0, Math.round(W / cw) - 1));
  const iy = Math.min(Math.floor(y / ch), Math.max(0, Math.round(H / ch) - 1));
  return [x - ix * cw, y - iy * ch, cw, ch, ix, iy];
};

const f = (x: number): string => x.toFixed(4);
const v3 = (c: readonly number[]): string => `vec3<f32>(${c.map(f).join(', ')})`;

export const CURTAIN_WALL_WGSL = /* wgsl */ `
// \`curtain-wall\` — see \`scenery/curtainWall.ts\`. [x, y, cellW, cellH] and [column, storey].
fn curtainCell(x: f32, y: f32, W: f32, H: f32) -> array<vec3<f32>, 2> {
  let nx = max(1.0, round(W / ${f(CURTAIN.cellW)}));
  let ny = max(1.0, round(H / ${f(CURTAIN.storeyM)}));
  let cw = W / nx;
  let ch = H / ny;
  let ix = min(floor(x / cw), nx - 1.0);
  let iy = min(floor(y / ch), ny - 1.0);
  return array<vec3<f32>, 2>(vec3<f32>(x - ix * cw, y - iy * ch, cw), vec3<f32>(ch, ix, iy));
}
const CURTAIN_MIN_H: f32 = ${f(CURTAIN.minH)};
const CURTAIN_SPANDREL_M: f32 = ${f(CURTAIN.spandrelM)};
const CURTAIN_SPANDREL = ${v3(CURTAIN.spandrel)};
const CURTAIN_SPANDREL_REFLECT: f32 = ${f(CURTAIN.spandrelReflect)};
`;
