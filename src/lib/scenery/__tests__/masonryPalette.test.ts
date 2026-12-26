import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { MASONRY, MASONRY_PALETTE_WGSL, isBrickColour, masonryRecolour } from '../masonryPalette';

// `masonry-palette`: a row of one kit model all wore the model's own brick.
// A share of buildings take another colour of their material: brick another
// brick (brown, orange, buff, brownstone), render another render.
describe('masonryPalette', () => {
  const seeds = Array.from({ length: 300 }, (_, i) => -1 + i / 150);
  const BRICK: [number, number, number] = [0.42, 0.13, 0.1];
  const RENDER: [number, number, number] = [0.78, 0.72, 0.6];
  const lum = (c: readonly number[]) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
  const key = (c: readonly number[]) => c.map((x) => x.toFixed(3)).join();

  it('tells brick from render', () => {
    expect(isBrickColour(BRICK)).toBe(true);
    expect(isBrickColour(RENDER)).toBe(false);
    expect(isBrickColour([0.5, 0.5, 0.5])).toBe(false);
  });

  it('recolours about the set share of buildings and leaves the rest as they were', () => {
    const changed = seeds.filter((s) => key(masonryRecolour(BRICK, s)) !== key(BRICK)).length;
    expect(changed / seeds.length).toBeGreaterThan(MASONRY.share - 0.12);
    expect(changed / seeds.length).toBeLessThan(MASONRY.share + 0.12);
  });

  it('gives one model several colours across a street', () => {
    const bricks = new Set(seeds.map((s) => key(masonryRecolour(BRICK, s))));
    const renders = new Set(seeds.map((s) => key(masonryRecolour(RENDER, s))));
    expect(bricks.size).toBeGreaterThanOrEqual(MASONRY.bricks.length);
    expect(renders.size).toBeGreaterThanOrEqual(MASONRY.renders.length);
  });

  it('keeps brick a brick and render a render', () => {
    for (const s of seeds) {
      const b = masonryRecolour(BRICK, s);
      expect(lum(b)).toBeLessThan(0.45);
      const r = masonryRecolour(RENDER, s);
      expect(lum(r)).toBeGreaterThan(0.4);
    }
  });

  it('keeps the grain: a darker texel stays darker', () => {
    const dark: [number, number, number] = [BRICK[0] * 0.7, BRICK[1] * 0.7, BRICK[2] * 0.7];
    for (const s of seeds.slice(0, 50)) expect(lum(masonryRecolour(dark, s))).toBeLessThanOrEqual(lum(masonryRecolour(BRICK, s)) + 1e-9);
  });

  it('stays in range for any colour', () => {
    fc.assert(
      fc.property(fc.tuple(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true })), fc.double({ min: -1, max: 1, noNaN: true }), (c, s) => {
        for (const x of masonryRecolour(c, s)) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(1);
        }
      }),
    );
  });

  it('defines what the scenery shader calls', () => {
    expect(MASONRY_PALETTE_WGSL).toContain('fn masonryRecolour(');
  });
});
