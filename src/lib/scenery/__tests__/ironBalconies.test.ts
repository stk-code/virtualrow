import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { IRONWORK_BASES, IRONWORK_SHARE, ironworkId } from '../ironBalconies';
import { blockOrielId } from '../blockOriels';

describe('iron-balconies', () => {
  it('takes a quarter of the pitched blocks the oriels leave, before the shops', () => {
    expect(IRONWORK_SHARE).toBe(0.25);
  });

  it('hangs iron balconies on about its share of the plain pitched seven-storey blocks', () => {
    expect([...IRONWORK_BASES].sort()).toEqual(['d-osm-residential-large-hip', 'd-osm-residential-large-mansard']);
    for (const base of IRONWORK_BASES) {
      let n = 0;
      for (let id = 0; id < 3000; id += 1) if (ironworkId(base, id) === `${base}-ironwork`) n += 1;
      expect(n / 3000).toBeCloseTo(IRONWORK_SHARE, 1);
    }
  });

  it('never touches a block with bays, another model, and is stable per id', () => {
    fc.assert(
      fc.property(fc.nat(), (id) => {
        const oriel = blockOrielId('d-osm-residential-large-hip', id);
        if (oriel.endsWith('-oriel')) expect(ironworkId(oriel, id)).toBe(oriel);
        expect(ironworkId('d-osm-residential-large', id)).toBe('d-osm-residential-large');
        expect(ironworkId('d-osm-residential-medium-mansard', id)).toBe('d-osm-residential-medium-mansard');
        expect(ironworkId('d-osm-residential-large-mansard', id)).toBe(ironworkId('d-osm-residential-large-mansard', id));
      }),
    );
  });
});
