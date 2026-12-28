import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { EAVE_SHADOW, eaveShadow } from '../eaveShadow';

describe('eave-shadow', () => {
  it('is darkest just under the eave and gone a soffit\'s depth below', () => {
    expect(eaveShadow(0)).toBeCloseTo(EAVE_SHADOW.strength, 6);
    expect(eaveShadow(EAVE_SHADOW.depthM)).toBe(0);
    expect(eaveShadow(3)).toBe(0);
    expect(eaveShadow(EAVE_SHADOW.depthM / 2)).toBeGreaterThan(0);
    expect(eaveShadow(EAVE_SHADOW.depthM / 2)).toBeLessThan(EAVE_SHADOW.strength);
  });

  it('leaves a gable above its eaves alone', () => {
    expect(eaveShadow(-0.5)).toBe(0);
  });

  it('never brightens and fades down the wall', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 5, noNaN: true }), fc.double({ min: 0, max: 5, noNaN: true }), (a, b) => {
        const [lo, hi] = a < b ? [a, b] : [b, a];
        expect(eaveShadow(lo)).toBeGreaterThanOrEqual(eaveShadow(hi));
        expect(eaveShadow(lo)).toBeGreaterThanOrEqual(0);
        expect(eaveShadow(lo)).toBeLessThanOrEqual(EAVE_SHADOW.strength);
      }),
    );
  });
});
