import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { mat4, type Mat4 } from '../../math/mat4';
import { vec3 } from '../../math/vec3';
import { crewStrokePose, oarSweep, type MutVec3 } from '../../plan/crewStroke';
import { scullPrimitiveTransform } from '../../plan/scullInstances';
import { DEFAULT_GRAPHICS_FEATURES } from '../../../scene/graphicsFeatures';
import { crewDriverFor, type ScullPoseArgs } from '../crewDriver';
import { hullSitFor, puppetStyleFor, sceneryLoaderFeatures } from '../featureOptions';
import { createPlacement, placeBoat, type BoatMotion } from '../characterPlacement';
import { createOarSplashState, updateOarSplash } from '../oarSplashParticles';
import { createPuddleDecalState, updatePuddleDecals } from '../puddleDecals';
import { hiddenInCockpit } from '../camera';
import { RouteCurve } from '../../math/curve';
import { WATER_SURFACE_Y } from '../../plan/waterStrip';

const identity = (): Mat4 => { const m = mat4(); m[0] = m[5] = m[10] = m[15] = 1; return m; };
const args = (): ScullPoseArgs => ({ boatTrs: identity(), sweep: 0, stroke: crewStrokePose('male', 0), bladeHeightRad: 0, featherRad: 0 });
const phase = fc.double({ min: 0, max: 0.999, noNaN: true });

describe('crewDriverFor', () => {
  it('the first rig rows exactly as it did', () => {
    fc.assert(fc.property(phase, (p) => {
      const a = crewDriverFor(false).pose(args(), 'female', p, 1);
      expect(a.sweep).toBe(oarSweep('female', p, 1));
      expect(a.stroke).toEqual(crewStrokePose('female', a.sweep));
    }));
  });

  it('two boats with a puppet do not share a pose', () => {
    const driver = crewDriverFor(true);
    const a = driver.pose(args(), 'male', 0, 1);
    const b = driver.pose(args(), 'male', 0.5, 1);
    expect(a.stroke).not.toBe(b.stroke);
    // …and a record keeps the pose it has, so a frame allocates none.
    const kept = a.stroke;
    expect(driver.pose(a, 'male', 0.3, 1).stroke).toBe(kept);
  });

  it('a puppet hull does not move with the stroke; its seat does', () => {
    const driver = crewDriverFor(true);
    const model = (nodeName: string, p: number) => Array.from(scullPrimitiveTransform(mat4(), { nodeName, nodeWorld: identity() }, driver.pose(args(), 'male', p, 1)));
    expect(model('Hull', 0)).toEqual(model('Hull', 0.5));
    expect(model('Seat_Pan', 0)[14]! - model('Seat_Pan', 0.5)[14]!).toBeCloseTo(-0.425, 2);
  });

  it('the spoons are on their own sides', () => {
    const driver = crewDriverFor(true);
    const a = driver.pose(args(), 'male', 0, 1);
    const out: MutVec3 = [0, 0, 0];
    expect(driver.spoon('left', a, out)[0]).toBeGreaterThan(1);
    expect(driver.spoon('right', a, out)[0]).toBeLessThan(-1);
  });
});

describe('the puppet flags', () => {
  const only = (id: string) => ({ ...DEFAULT_GRAPHICS_FEATURES, [id]: true });
  it('each material brings the puppet and its hull', () => {
    expect(puppetStyleFor(undefined)).toBeNull();
    expect(hullSitFor(undefined)).toBeUndefined();
    for (const [id, style] of [['puppet-rower', 'wood'], ['puppet-felt', 'felt'], ['puppet-vinyl', 'vinyl']] as const) {
      expect(sceneryLoaderFeatures(only(id)).puppet).toBe(style);
      expect(hullSitFor(only(id))).toBeCloseTo(0.04, 9);
    }
  });
  it('the cockpit view leaves the puppet’s head and trunk out, not its hands', () => {
    for (const n of ['Neck_Joint', 'Headband_Trim', 'Head_Wood', 'Torso_Collar_Trim']) expect(hiddenInCockpit(n), n).toBe(true);
    for (const n of ['LeftHand_Wood', 'LeftArm_Fore_Wood', 'LeftThigh']) expect(hiddenInCockpit(n), n).toBe(false);
  });
});

describe('a boat that lies in the water', () => {
  const curve = new RouteCurve([vec3(0, 0, 0), vec3(0, 0, 100), vec3(0, 0, 200)]);
  const frame = { paceSPer500: 120, distanceMeters: 50, cadence: 20, isPlaying: true, holdBoat: false, finished: false, intensityFactor: 1, elapsedSeconds: 25, ghost: null };
  const y = (options: Parameters<typeof placeBoat>[6]) => placeBoat(createPlacement(), curve, frame, 200, 200, 0, options).modelMatrix[13]!;
  const motion: BoatMotion = { surgeOffsetMetres: 0, pitchRad: 0, balanceRollRad: 0, yawDeltaRad: 0, trimRad: 0, heaveMetres: 0.01 };
  it('sits its own height over the still water, or over the drawn surface', () => {
    expect(y({ sitMetres: 0.04 })).toBeCloseTo(WATER_SURFACE_Y + 0.04, 5);
    expect(y({ sitMetres: 0.04, surface: () => ({ y: 0.3, gx: 0, gz: 0 }) })).toBeCloseTo(0.34, 5);
    expect(y({ sitMetres: 0.04, motion })).toBeCloseTo(WATER_SURFACE_Y + 0.05, 5);
  });
  it('without a sit height keeps the old lift', () => {
    expect(y({})).toBeCloseTo(0.2, 5);
  });
});

describe('oar-water', () => {
  const blades = { portX: 3, portZ: 11, stbdX: -3, stbdZ: 12 };
  it('the splash bursts at the spoons', () => {
    const s = createOarSplashState();
    s.lastPhase = 0.9;
    updateOarSplash(s, 100, 100, 0, 0.05, true, 0.02, blades);
    expect(s.spawnCount).toBeGreaterThan(0);
    for (let i = 0; i < s.spawnCount; i += 1) {
      expect(Math.abs(Math.abs(s.pool[i * 12]!) - 3)).toBeLessThan(0.2);
      expect(Math.abs(s.pool[i * 12 + 2]! - 11.5)).toBeLessThan(0.7);
    }
  });
  it('the puddles open where the spoons come out', () => {
    const s = createPuddleDecalState();
    const step = (warpedPhase: number) => updatePuddleDecals(s, { boatKey: 'a', boatWorldX: 100, boatWorldZ: 100, boatHeadingRadians: 0, warpedPhase, strokeAmplitude: 1, dtSeconds: 0, blades });
    step(0.5);
    step(0.6);
    expect(Array.from(s.pool.slice(0, 2))).toEqual([3, 11]);
    expect(Array.from(s.pool.slice(4, 6))).toEqual([-3, 12]);
  });
});
