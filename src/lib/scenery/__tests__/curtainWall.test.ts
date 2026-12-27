import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { CURTAIN, CURTAIN_WALL_WGSL, curtainCell } from '../curtainWall';

describe('curtainWall (curtain-wall)', () => {
  it('tiles the quad exactly: whole cells near the authored size, the point inside its cell', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 2, max: 80, noNaN: true }),
        fc.double({ min: CURTAIN.minH, max: 300, noNaN: true }),
        fc.double({ min: 0, max: 0.999999, noNaN: true }),
        fc.double({ min: 0, max: 0.999999, noNaN: true }),
        (W, H, u, v) => {
          const [x, y, cw, ch, ix, iy] = curtainCell(u * W, v * H, W, H);
          expect(Number.isInteger(W / cw + 1e-9) || Math.abs(W / cw - Math.round(W / cw)) < 1e-6).toBe(true);
          expect(Math.abs(H / ch - Math.round(H / ch))).toBeLessThan(1e-6);
          expect(cw).toBeGreaterThan(CURTAIN.cellW * 0.6);
          expect(ch).toBeGreaterThan(CURTAIN.storeyM * 0.6);
          expect(ch).toBeLessThan(CURTAIN.storeyM * 1.5);
          expect(x).toBeGreaterThanOrEqual(-1e-9);
          expect(x).toBeLessThanOrEqual(cw + 1e-9);
          expect(y).toBeGreaterThanOrEqual(-1e-9);
          expect(y).toBeLessThanOrEqual(ch + 1e-9);
          expect(ix * cw + x).toBeCloseTo(u * W, 6);
          expect(iy * ch + y).toBeCloseTo(v * H, 6);
        },
      ),
    );
  });

  it('cuts a 30 m by 72 m face into 19 columns of 20 storeys', () => {
    const [, , cw, ch] = curtainCell(0, 0, 30, 72);
    expect(30 / cw).toBeCloseTo(19, 9);
    expect(72 / ch).toBeCloseTo(20, 9);
  });

  it('carries the same grid into the shader', () => {
    expect(CURTAIN_WALL_WGSL).toContain('fn curtainCell(');
    expect(CURTAIN_WALL_WGSL).toContain(CURTAIN.cellW.toFixed(4));
    expect(CURTAIN_WALL_WGSL).toContain(CURTAIN.storeyM.toFixed(4));
  });
});
