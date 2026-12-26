import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { windowFrame } from '../windowDetail';
import { SURROUND, WINDOW_SURROUNDS_WGSL, surroundInsets, surroundStyleOf, windowSurround } from '../windowSurrounds';

// `window-surrounds`: a historic house's windows sit in stone — a sill
// under them, a lintel over them, often a full architrave, sometimes a
// keystone. The kit's panes were bare holes in the wall, so Prague's and
// Hamburg's old rows read as one modern block repeated (reports/gfx/sv-14).
describe('windowSurrounds', () => {
  const seeds = Array.from({ length: 200 }, (_, i) => -1 + i / 100);

  it('gives about half the buildings surrounds, and leaves the rest bare', () => {
    const dressed = seeds.filter((s) => surroundStyleOf(s) > 0).length;
    expect(dressed).toBeGreaterThan(70);
    expect(dressed).toBeLessThan(140);
  });

  it('draws nothing on a bare building, or on a ribbon pane', () => {
    const bare = seeds.find((s) => surroundStyleOf(s) === 0)!;
    expect(surroundInsets(1.2, 1.6, surroundStyleOf(bare))).toEqual([0, 0, 0, 0]);
    expect(surroundInsets(SURROUND.maxPaneM + 0.5, 1.6, 1)).toEqual([0, 0, 0, 0]);
  });

  it('puts a sill under and a lintel over every dressed window, and leaves its middle glass', () => {
    for (const style of [1, 2, 3]) {
      const ins = surroundInsets(1.2, 1.6, style);
      expect(windowSurround(0.6, 0.03, 1.2, 1.6, 0.005, ins, style)).toBeCloseTo(1, 3);
      expect(windowSurround(0.6, 1.57, 1.2, 1.6, 0.005, ins, style)).toBeCloseTo(1, 3);
      expect(windowSurround(0.6, 0.8, 1.2, 1.6, 0.005, ins, style)).toBe(0);
    }
  });

  it('runs an architrave down the sides, where a sill and lintel leave them glass', () => {
    const sill = surroundInsets(1.2, 1.6, 1);
    const arch = surroundInsets(1.2, 1.6, 2);
    expect(windowSurround(0.03, 0.8, 1.2, 1.6, 0.005, sill, 1)).toBe(0);
    expect(windowSurround(0.03, 0.8, 1.2, 1.6, 0.005, arch, 2)).toBeCloseTo(1, 3);
  });

  it('raises a keystone at the middle of the lintel', () => {
    const ins = surroundInsets(1.2, 1.6, 3);
    const y = 1.6 - ins[3] - 0.04;
    expect(windowSurround(0.6, y, 1.2, 1.6, 0.005, ins, 3)).toBeCloseTo(1, 3);
    expect(windowSurround(0.25, y, 1.2, 1.6, 0.005, ins, 3)).toBe(0);
  });

  // A 1 m sash window in a 0.1 m architrave is a 0.8 m opening: it keeps the
  // whole window's glazing bars, counted on the pane, not on the opening.
  it('keeps a dressed window\'s glazing bars', () => {
    const [l, r, b, t] = surroundInsets(1.0, 1.4, 2);
    const W = 1.0 - l - r;
    const H = 1.4 - b - t;
    expect(windowFrame(W / 2, H / 2, W, H, 0.005, 2, 1.0, 1.4)).toBeCloseTo(1, 3);
    expect(windowFrame(W / 2, H / 2, W, H, 0.005, 2)).toBe(0);
  });

  it('keeps the glass the larger part of any pane', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.3, max: 3, noNaN: true }), fc.double({ min: 0.3, max: 4, noNaN: true }), fc.integer({ min: 0, max: 3 }), (W, H, style) => {
        const [l, r, b, t] = surroundInsets(W, H, style);
        expect(l + r).toBeLessThanOrEqual(0.4 * W + 1e-9);
        expect(b + t).toBeLessThanOrEqual(0.4 * H + 1e-9);
      }),
    );
  });

  it('fades to its average coverage once a pixel spans the stone', () => {
    const ins = surroundInsets(1.2, 1.6, 2);
    const far = [0.1, 0.4, 0.8, 1.2].map((y) => windowSurround(0.6, y, 1.2, 1.6, 2, ins, 2));
    expect(Math.max(...far) - Math.min(...far)).toBeLessThan(0.02);
    expect(far[0]!).toBeGreaterThan(0.05);
    expect(far[0]!).toBeLessThan(0.6);
  });

  it('defines what the scenery shader calls', () => {
    expect(WINDOW_SURROUNDS_WGSL).toContain('fn surroundStyleOf(');
    expect(WINDOW_SURROUNDS_WGSL).toContain('fn surroundInsets(');
    expect(WINDOW_SURROUNDS_WGSL).toContain('fn windowSurround(');
    expect(WINDOW_SURROUNDS_WGSL).toContain('fn surroundStone(');
  });
});
