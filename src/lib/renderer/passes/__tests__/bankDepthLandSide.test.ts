// #755 FR4 — the bank's shadow caster follows the lit bank onto one side.
import { describe, expect, it, vi } from 'vitest';
import { createBankDepthPipeline } from '../bankDepth';
import { buildBankStrips } from '../../plan/bankStrip';
import { makeMockDevice } from '../../__tests__/_mockWebGPU';
import { RouteCurve } from '../../math/curve';
import { vec3 } from '../../math/vec3';

describe('bankDepth landSide (#755 FR4)', () => {
  it('casts from one bank strip on a coastal course', async () => {
    const curve = new RouteCurve([vec3(0, 0, 0), vec3(0, 0, -300)], false);
    const device = makeMockDevice() as unknown as GPUDevice;
    const both = await createBankDepthPipeline(device, { curve, footprint: null });
    const left = await createBankDepthPipeline(device, { curve, footprint: null, landSide: 'left' });
    expect(both.indexCount).toBeGreaterThan(0);
    // One of the two strips; a coastal course also gets no basin ring.
    const strips = buildBankStrips({ curve, footprint: null }).indices.length;
    expect(left.indexCount).toBe(strips / 2);
    expect(both.indexCount).toBeGreaterThan(strips);
  });
});

describe('bankDepth with a waterfront', () => {
  it('casts from the raised strip the lit pass draws', async () => {
    const curve = new RouteCurve([vec3(0, 0, 0), vec3(0, 0, -300)], false);
    const highest = async (liftM: number): Promise<number> => {
      const device = makeMockDevice() as unknown as GPUDevice;
      const writes = vi.spyOn(device.queue, 'writeBuffer');
      await createBankDepthPipeline(device, {
        curve, footprint: null, fronts: { waterfrontForProgress: () => ({ kind: 'quay', liftM }) },
      });
      const strip = writes.mock.calls.flatMap((c) => (c[2] instanceof Float32Array && c[2].length > 100 ? [c[2]] : []))[0];
      if (!strip) throw new Error('no strip uploaded');
      return strip.reduce((top, y, i) => (i % 3 === 1 ? Math.max(top, y) : top), -Infinity);
    };
    expect((await highest(1.3)) - (await highest(0))).toBeCloseTo(1.3, 4);
  });
});
