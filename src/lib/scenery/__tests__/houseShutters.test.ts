import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { HOUSE_SHUTTER_BASES, HOUSE_SHUTTER_SHARE, hasShutterVariant, houseShutterId } from '../houseShutters';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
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

  const rows = ['', '-hip', '-steep', '-gambrel'].flatMap((form) => ['-x2', '-x3', '-x1-d2', '-x2-d2', '-x3-d2'].map((row) => `d-osm-residential-small${row}${form}`));

  it('hangs them on the New England home\'s rows too, each served from the terrace set', () => {
    for (const row of rows) {
      expect(hasShutterVariant(row), row).toBe(true);
      const ids = Array.from({ length: 3000 }, (_, id) => houseShutterId(row, id));
      expect(ids.filter((v) => v === `${row}-shutters`).length / 3000).toBeCloseTo(HOUSE_SHUTTER_SHARE, 1);
      expect(existsSync(join(process.cwd(), 'public/assets/buildings/terraces', `${row}-shutters.glb`)), `${row}-shutters`).toBe(true);
    }
  });

  it('never on a porched home or row, the house-small rows, the lone x1, or another model', () => {
    fc.assert(
      fc.property(fc.nat(), (id) => {
        expect(houseShutterId(housePorchId('d-osm-residential-small', id), id).endsWith('-porch-shutters')).toBe(false);
        expect(houseShutterId('d-osm-residential-small-x2-porch', id)).toBe('d-osm-residential-small-x2-porch');
        expect(houseShutterId('d-osm-house-small-x2', id)).toBe('d-osm-house-small-x2');
        expect(houseShutterId('d-osm-residential-small-x1', id)).toBe('d-osm-residential-small-x1');
        expect(houseShutterId('d-osm-residential-small-x2-low', id)).toBe('d-osm-residential-small-x2-low');
        expect(houseShutterId('d-osm-residential-medium', id)).toBe('d-osm-residential-medium');
      }),
    );
  });
});
