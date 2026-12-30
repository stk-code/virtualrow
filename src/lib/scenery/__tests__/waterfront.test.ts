import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  APRON_BACK_M,
  APRON_LEVEL_M,
  TERMINUS_SOFT_M,
  WATERFRONT_LOOK,
  apronShare,
  clashesWithWaterfront,
  waterfrontForProgress,
  waterfrontLiftAt,
} from '../waterfront';
import { BANK_COLUMNS, buildBankStrips } from '../../renderer/plan/bankStrip';
import { FRONT_FLOATS } from '../../renderer/plan/bankFront';
import { RouteCurve } from '../../renderer/math/curve';
import { vec3 } from '../../renderer/math/vec3';

const quay = waterfrontForProgress(() => 'quay', 1000);

describe('waterfront lift', () => {
  it('is the look\'s own height mid-course and nothing at either end', () => {
    expect(quay(0.5, 'left').liftM).toBeCloseTo(WATERFRONT_LOOK.quay.liftM, 6);
    expect(quay(0, 'left')).toEqual({ kind: 'soft', liftM: 0 });
    expect(quay(1 - TERMINUS_SOFT_M / 2000, 'right').kind).toBe('soft');
  });

  it('never rises inland, never leaves [0, 1], and is 0 on the water', () => {
    fc.assert(fc.property(fc.double({ min: -50, max: 200, noNaN: true }), fc.double({ min: 0, max: 50, noNaN: true }), (d, more) => {
      expect(apronShare(d)).toBeGreaterThanOrEqual(0);
      expect(apronShare(d)).toBeLessThanOrEqual(1);
      if (d >= 0) expect(apronShare(d + more)).toBeLessThanOrEqual(apronShare(d));
    }));
    expect(waterfrontLiftAt({ kind: 'quay', liftM: 1 }, -0.1)).toBe(0);
  });

  it('bends only at bank-strip columns, so the mesh and the rule agree', () => {
    const metres = BANK_COLUMNS.map((c) => c * 60);
    for (const bend of [APRON_LEVEL_M, APRON_BACK_M]) expect(metres.some((m) => Math.abs(m - bend) < 1e-9)).toBe(true);
  });
});

describe('clashesWithWaterfront', () => {
  it('drops scattered walls everywhere and reeds only at a built edge', () => {
    expect(clashesWithWaterfront('f05-bank-sheet-piling', 'soft', 3)).toBe(true);
    expect(clashesWithWaterfront('f03-bank-reed-margin', 'soft', 3)).toBe(false);
    expect(clashesWithWaterfront('f03-bank-reed-margin-cane', 'promenade', 3)).toBe(true);
    expect(clashesWithWaterfront('e04-english-oak', 'promenade', 9)).toBe(false);
    expect(clashesWithWaterfront('f18-grass-tuft-clump', 'harbour', 12)).toBe(true);
    expect(clashesWithWaterfront('f18-grass-tuft-clump', 'timber', 12)).toBe(false);
  });
});

describe('the bank strip with a waterfront', () => {
  const curve = new RouteCurve([vec3(0, 0, 0), vec3(0, 0, -500), vec3(0, 0, -1000)], false);
  const build = (fronts?: Parameters<typeof buildBankStrips>[0] extends infer O ? (O extends { fronts?: infer F } ? F : never) : never) =>
    buildBankStrips({ curve, lipMetres: 0.5, footprint: null, ...(fronts ? { fronts } : {}) });

  it('raises the wall by its lift and leaves the outer edge and the lip\'s foot alone', () => {
    const plain = build();
    const walled = build({ waterfrontForProgress: quay });
    let raised = 0;
    for (let v = 0; v < plain.positions.length / 3; v += 1) {
      const dy = (walled.positions[v * 3 + 1] ?? 0) - (plain.positions[v * 3 + 1] ?? 0);
      const d = plain.sides[v * 2 + 1] ?? 0;
      expect(dy).toBeGreaterThanOrEqual(0);
      if (d >= APRON_BACK_M) expect(dy).toBeCloseTo(0, 5);
      raised = Math.max(raised, dy);
    }
    expect(raised).toBeCloseTo(WATERFRONT_LOOK.quay.liftM, 4);
  });

  it('records one material a vertex and carries the path\'s place past its end', () => {
    const { fronts, positions } = build({ waterfrontForProgress: quay, bankPathForProgress: (p) => (p < 0.5 ? 9 : null) });
    if (!fronts) throw new Error('no fronts');
    expect(fronts).toHaveLength((positions.length / 3) * FRONT_FLOATS);
    for (let v = 0; v < fronts.length; v += FRONT_FLOATS) {
      expect((fronts[v] ?? 0) + (fronts[v + 1] ?? 0) + (fronts[v + 2] ?? 0)).toBeLessThanOrEqual(1);
      if (fronts[v + 5] === 0 && (fronts[v + 3] ?? 0) > 0) expect(fronts[v + 6]).toBe(9);
    }
  });
});
