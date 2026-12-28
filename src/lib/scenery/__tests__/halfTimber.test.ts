import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { HALF_TIMBER_BASES, HALF_TIMBER_CLIMATES, HALF_TIMBER_SHARE, halfTimberId, halfTimberMaterialCode } from '../halfTimber';
import { packKitMaterial } from '../buildingMaterials';

describe('half-timber', () => {
  it('frames about its share of the plain gabled blocks', () => {
    for (const base of HALF_TIMBER_BASES) {
      let n = 0;
      for (let id = 0; id < 3000; id += 1) if (halfTimberId(base, id) === `${base}-timber`) n += 1;
      expect(n / 3000).toBeCloseTo(HALF_TIMBER_SHARE, 1);
    }
  });

  it('frames the two-storey gabled block too', () => {
    expect([...HALF_TIMBER_BASES].sort()).toEqual(['d-osm-residential-medium-gable', 'd-osm-residential-medium-gable-low']);
  });

  it('only in central and north-west Europe', () => {
    expect([...HALF_TIMBER_CLIMATES].sort()).toEqual(['continental', 'oceanic']);
  });

  it('never touches another model, and is stable per id', () => {
    fc.assert(
      fc.property(fc.nat(), (id) => {
        expect(halfTimberId('d-osm-residential-medium-gable-shop', id)).toBe('d-osm-residential-medium-gable-shop');
        expect(halfTimberId('d-osm-residential-medium', id)).toBe('d-osm-residential-medium');
        expect(halfTimberId('d-osm-residential-medium-gable', id)).toBe(halfTimberId('d-osm-residential-medium-gable', id));
      }),
    );
  });

  it('renders the infill, so no brick shows between the timbers', () => {
    expect(halfTimberMaterialCode('d-osm-residential-medium-gable-timber')).toBe(packKitMaterial({ facade: 'render', roof: 'tile' }));
    expect(halfTimberMaterialCode('d-osm-residential-medium-gable')).toBeNull();
  });
});
