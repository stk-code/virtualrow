import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { HOUSE_PORCH_BASES, housePorchId } from '../housePorches';
import { isGardenHome } from '../gardenBoundaries';

describe('house-porches', () => {
  it('gives about two in five small homes a porch', () => {
    let porched = 0;
    for (let id = 0; id < 2000; id += 1) if (housePorchId('d-osm-residential-small-hip', id).endsWith('-porch')) porched += 1;
    expect(porched / 2000).toBeGreaterThan(0.34);
    expect(porched / 2000).toBeLessThan(0.46);
  });

  it('covers the gable, hip, gambrel and steep homes, not the low, veranda or row ones', () => {
    expect(HOUSE_PORCH_BASES.size).toBe(8);
    fc.assert(
      fc.property(fc.nat(), fc.constantFrom('d-osm-residential-small-low', 'd-osm-house-small-veranda', 'd-osm-residential-small-x2', 'd-osm-residential-medium'), (id, other) => {
        expect(housePorchId(other, id)).toBe(other);
      }),
    );
  });

  it('keeps a porched home a garden home', () => {
    for (const base of HOUSE_PORCH_BASES) expect(isGardenHome(`${base}-porch`)).toBe(true);
  });
});
