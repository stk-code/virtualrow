import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { HOUSE_SHUTTER_BASES, HOUSE_SHUTTER_SHARE, houseShutterId } from '../houseShutters';
import { housePorchId } from '../housePorches';
import { isGardenHome } from '../gardenBoundaries';

describe('house-shutters', () => {
  it('hangs shutters on about its share of the small homes, and keeps them garden homes', () => {
    for (const base of HOUSE_SHUTTER_BASES) {
      const ids = Array.from({ length: 3000 }, (_, id) => houseShutterId(base, id));
      expect(ids.filter((v) => v === `${base}-shutters`).length / 3000).toBeCloseTo(HOUSE_SHUTTER_SHARE, 1);
      expect(isGardenHome(`${base}-shutters`)).toBe(true);
    }
  });

  it('never on a porched home, a row or another model', () => {
    fc.assert(
      fc.property(fc.nat(), (id) => {
        expect(houseShutterId(housePorchId('d-osm-residential-small', id), id).endsWith('-porch-shutters')).toBe(false);
        expect(houseShutterId('d-osm-residential-small-x2', id)).toBe('d-osm-residential-small-x2');
        expect(houseShutterId('d-osm-residential-medium', id)).toBe('d-osm-residential-medium');
      }),
    );
  });
});
