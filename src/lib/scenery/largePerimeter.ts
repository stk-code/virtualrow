/**
 * `large-perimeter` (docs/graphics-roadmap.md) — a large block (a slab, a
 * seven-storey city block) stands at most two by two in its footprint
 * (`REPEAT_MAX_LARGE`: twelve copies of one cost 0.45 ms). On a footprint of
 * a city block or a campus (Boston's: 60 to 90 m a side) the copies were
 * stretched four or five times wider than tall, windows and all. Up to four
 * a side now, but only round the edge: the perimeter block, its courtyard
 * open, as such blocks are built — twelve copies at most, none unseen.
 */
export const LARGE_PERIMETER_MAX = 4;

/** Whether a cell of an `along` x `deep` grid lies on its edge (the courtyard's cells are left out). */
export const perimeterCell = (k: number, r: number, along: number, deep: number): boolean =>
  k === 0 || r === 0 || k === along - 1 || r === deep - 1;
