import { describe, expect, it } from 'vitest';
import { NO_INSETS, sanitiseInsets } from '../projectionWithInsets';

// `sanitiseInsets` moved here from rideScene.ts (line budget, #1141) — its
// coercion law travels with the type it produces.
describe('sanitiseInsets', () => {
  it('keeps finite positive sides and zeroes the rest', () => {
    expect(sanitiseInsets({ top: 120, right: 40, bottom: 0, left: -5 })).toEqual({
      top: 120,
      right: 40,
      bottom: 0,
      left: 0,
    });
  });

  it('answers no insets for anything that is not an object of numbers', () => {
    expect(sanitiseInsets(null)).toEqual(NO_INSETS);
    expect(sanitiseInsets('120px')).toEqual(NO_INSETS);
    expect(sanitiseInsets(undefined)).toEqual(NO_INSETS);
    expect(sanitiseInsets({ top: Number.NaN })).toEqual(NO_INSETS);
    expect(sanitiseInsets({ top: Infinity })).toEqual(NO_INSETS);
  });
});
