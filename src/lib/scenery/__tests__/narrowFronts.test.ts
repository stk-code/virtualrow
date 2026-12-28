import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { NARROW_IDS, NARROW_MARGIN, narrowFrontFor } from '../narrowFronts';

describe('narrowFronts (narrow-fronts)', () => {
  it('takes the town house for a plot that squeezes the block to half its width', () => {
    // The block at 0.46 of its width; the town house nearly true.
    const n = narrowFrontFor(Math.abs(Math.log(0.46)), 0.92, 0.84, 7);
    expect(n).not.toBeNull();
    expect(NARROW_IDS).toContain(n!.id);
    expect(n!.turn).toBe(false);
  });

  it('keeps the block where it already fits', () => {
    expect(narrowFrontFor(0.05, 2, 1, 7)).toBeNull();
  });

  it('turns the house when the plot runs the other way', () => {
    // A 10 m front, 7 m deep: the town house turned fits exactly.
    const n = narrowFrontFor(1, 10 / 7, 7 / 10, 3);
    expect(n?.turn).toBe(true);
  });

  it('only ever fits better than the block, by the margin', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 2, noNaN: true }), fc.double({ min: 0.2, max: 5, noNaN: true }), fc.double({ min: 0.2, max: 5, noNaN: true }), fc.integer(), (block, a, b, id) => {
        const n = narrowFrontFor(block, a, b, id);
        if (!n) return;
        const fit = n.turn ? Math.max(Math.abs(Math.log((a * 7) / 10)), Math.abs(Math.log((b * 10) / 7))) : Math.max(Math.abs(Math.log(a)), Math.abs(Math.log(b)));
        expect(fit).toBeLessThan(block - NARROW_MARGIN);
      }),
    );
  });

  it('splits the plots between the two fronts', () => {
    const ids = new Set(Array.from({ length: 64 }, (_, i) => narrowFrontFor(1, 1, 1, i)!.id));
    expect(ids.size).toBe(2);
  });
});
