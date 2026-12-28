import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { FIVE_BALCONIES, FIVE_IDS, FIVE_MAX_M, fiveStoreyId } from '../blockStoreys';

describe('blockStoreys (block-storeys)', () => {
  it('draws a 19 m block five storeys high, in its own roof', () => {
    expect(fiveStoreyId('d-osm-residential-large-hip', 19, 1)).toBe('d-osm-residential-large-hip-five');
    expect(fiveStoreyId('d-osm-residential-large-mansard', 19, 1)).toBe('d-osm-residential-large-mansard-five');
  });

  it('keeps the seven-storey block for a 25 m one, and any other model', () => {
    expect(fiveStoreyId('d-osm-residential-large', 25, 1)).toBeNull();
    expect(fiveStoreyId('d-osm-residential-medium', 19, 1)).toBeNull();
  });

  it('gives some flat ones balconies', () => {
    const ids = new Set(Array.from({ length: 64 }, (_, i) => fiveStoreyId('d-osm-residential-large', 19, i)));
    expect(ids).toEqual(new Set(['d-osm-residential-large-five', FIVE_BALCONIES]));
  });

  it('switches at one height and only ever draws its own ids', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.1, max: 60, noNaN: true }), fc.integer(), (h, id) => {
        const five = fiveStoreyId('d-osm-residential-large', h, id);
        expect(five !== null).toBe(h < FIVE_MAX_M);
        if (five) expect(FIVE_IDS).toContain(five);
      }),
    );
  });
});
