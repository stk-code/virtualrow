/**
 * `masonry-palette` (docs/graphics-roadmap.md) — another colour of the same
 * material for a share of buildings.
 *
 * A street of one kit model wore one brick: the model's own colour, varied
 * only by `wall-variety`'s light tones. Real rows mix red, brown and orange
 * brick, buff brick, brownstone; rendered fronts are cream, ochre, pink,
 * grey. A share of buildings take a colour of their wall's own material from
 * a muted palette (docs/art-direction.md: grounded-natural): brick (red over
 * green and blue) from the bricks, anything else from the renders. The
 * texel's brightness against the model colour is kept, so grain, light and
 * shade survive. Applied to the wall's vertex colour before the atlas grain.
 * Pure; the WGSL is the same.
 */

export const MASONRY = {
  share: 0.5,
  bricks: [
    [0.3, 0.14, 0.1], // brown
    [0.5, 0.2, 0.11], // orange-red
    [0.55, 0.45, 0.3], // buff
    [0.27, 0.17, 0.13], // brownstone
    [0.36, 0.12, 0.12], // plum
  ] as const,
  renders: [
    [0.85, 0.8, 0.66], // cream
    [0.8, 0.66, 0.42], // ochre
    [0.82, 0.68, 0.62], // dusty pink
    [0.7, 0.71, 0.7], // grey
    [0.7, 0.75, 0.65], // pale green
  ] as const,
  /** How much of the texel's own brightness rides on the new colour. */
  keepLum: 0.5,
} as const;

type Rgb = readonly [number, number, number];

const fract = (x: number): number => x - Math.floor(x);
const lumOf = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export const isBrickColour = (c: Rgb): boolean => c[0] > c[1] * 1.5 && c[0] > c[2] * 1.5 && lumOf(c) < 0.45;

export const masonryRecolour = (c: Rgb, seed: number): [number, number, number] => {
  const h = fract(Math.sin(seed * 41.9 + 3.3) * 43758.5453);
  if (h >= MASONRY.share) return [c[0], c[1], c[2]];
  const brick = isBrickColour(c);
  const list = brick ? MASONRY.bricks : MASONRY.renders;
  const t = list[Math.min(list.length - 1, Math.floor((h / MASONRY.share) * list.length))]!;
  const lc = Math.max(lumOf(c), 1e-4);
  const lt = lumOf(t);
  // The texel's brightness relative to the palette colour, half kept.
  const k = Math.pow(lc / lt, MASONRY.keepLum);
  return [clamp01(t[0] * k), clamp01(t[1] * k), clamp01(t[2] * k)];
};

const f = (x: number): string => x.toFixed(4);
const v3 = (c: readonly number[]): string => `vec3<f32>(${f(c[0]!)}, ${f(c[1]!)}, ${f(c[2]!)})`;
const pick = (list: readonly (readonly number[])[], i: string): string =>
  list.slice(1).reduce((acc, c, n) => `select(${acc}, ${v3(c)}, ${i} == ${n + 1}u)`, v3(list[0]!));

export const MASONRY_PALETTE_WGSL = /* wgsl */ `
// \`masonry-palette\` — see \`scenery/masonryPalette.ts\`.
fn masonryRecolour(c: vec3<f32>, seed: f32) -> vec3<f32> {
  let h = fract(sin(seed * 41.9 + 3.3) * 43758.5453);
  if (h >= ${f(MASONRY.share)}) {
    return c;
  }
  let Y = vec3<f32>(0.2126, 0.7152, 0.0722);
  let lc = max(dot(c, Y), 1e-4);
  let brick = c.r > c.g * 1.5 && c.r > c.b * 1.5 && lc < 0.45;
  let i = min(u32(h / ${f(MASONRY.share)} * ${MASONRY.bricks.length}.0), ${MASONRY.bricks.length - 1}u);
  let t = select(${pick(MASONRY.renders, 'i')}, ${pick(MASONRY.bricks, 'i')}, brick);
  let k = pow(lc / dot(t, Y), ${f(MASONRY.keepLum)});
  return clamp(t * k, vec3<f32>(0.0), vec3<f32>(1.0));
}
`;
