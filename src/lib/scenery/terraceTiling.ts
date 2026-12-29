/**
 * `terrace-tiling` (docs/graphics-roadmap.md) — a built terrace (three by
 * two houses under one roof, one model) stood alone in its footprint, however
 * big: on Boston's long residential blocks by the river a row of three was
 * drawn four times its width, every door and window with it. Where the row
 * would be stretched past half again its size on an axis, it now stands two
 * or three times along that axis (each copy its own building under
 * `row-variety`), so only the egregious rows pay for more copies. Pure.
 */

/** The stretch on an axis from which the row is tiled. */
export const TILE_FROM = 1.5;
/** The most copies of the row on an axis. */
export const TILE_MAX = 3;

/** How many copies of the built row stand along an axis it would be stretched `scale` times on. */
export const terraceTiles = (scale: number): number =>
  scale > TILE_FROM ? Math.min(TILE_MAX, Math.max(2, Math.round(scale))) : 1;
