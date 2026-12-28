// ============================================================================
// cameraAim — the gfx lab's aimed shot (`GFX_AIM`, test seams only).
//
// `GFX_FOCUS` parks the boat where it passes closest to a kit model, but the
// rig still looks along the course: a landmark 400 m inland (a chimney, a
// radio mast) stays a few pixels at the frame's edge. A spec sets
//
//   window.__ROWER3D_CAMERA_AIM = { at: [x, y, z], distanceM: 150, eyeY: 2 }
//
// and the camera stands `distanceM` from `at`, on the boat's side of it, at
// height `eyeY`, looking at `at`; a negative `distanceM` stands as far on
// the other side (a building's street front). An optional `turnDeg` walks the
// eye round the model by that angle, from +x toward +z, keeping its distance:
// a front that faces neither the boat nor away from it. An optional `from`,
// a unit direction in x-z (a focus spot's `front`), names the side to stand
// on in place of the boat's: the model's own street front. Never read without
// `testSeamsEnabled`.
// ============================================================================

import { testSeamsEnabled } from '../../deployEnv';
import type { Vec3 } from '../math/vec3';

export interface CameraAim {
  at: [number, number, number];
  distanceM: number;
  eyeY: number;
  /** Degrees to walk the eye round the model from the boat's side (+x toward +z); 0 when unset. */
  turnDeg?: number;
  /** The x-z direction from `at` to stand along in place of the boat's side. */
  from?: [number, number];
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The aim a lab spec asked for, or `null`. */
export const readCameraAim = (host: unknown): CameraAim | null => {
  if (!testSeamsEnabled(host) || typeof host !== 'object' || host === null || !('__ROWER3D_CAMERA_AIM' in host)) return null;
  const raw: unknown = host.__ROWER3D_CAMERA_AIM;
  if (typeof raw !== 'object' || raw === null || !('at' in raw) || !('distanceM' in raw) || !('eyeY' in raw)) return null;
  const { at, distanceM, eyeY } = raw;
  const turnDeg: unknown = 'turnDeg' in raw ? raw.turnDeg : undefined;
  const from: unknown = 'from' in raw ? raw.from : undefined;
  if (!Array.isArray(at) || at.length !== 3) return null;
  const [x, y, z]: unknown[] = at;
  if (!finite(x) || !finite(y) || !finite(z) || !finite(distanceM) || distanceM === 0 || !finite(eyeY)) return null;
  if (turnDeg !== undefined && !finite(turnDeg)) return null;
  let side: [number, number] | undefined;
  if (from !== undefined) {
    if (!Array.isArray(from) || from.length !== 2) return null;
    const [fx, fz]: unknown[] = from;
    if (!finite(fx) || !finite(fz) || Math.hypot(fx, fz) < 1e-6) return null;
    side = [fx, fz];
  }
  return {
    at: [x, y, z],
    distanceM,
    eyeY,
    ...(turnDeg === undefined ? {} : { turnDeg }),
    ...(side === undefined ? {} : { from: side }),
  };
};

/** Re-aim the applied camera at the lab's target, when one is set. */
export const aimCamera = (
  applied: { position: Vec3; lookAt: Vec3 },
  boat: Vec3,
  host: unknown = globalThis,
): void => {
  const aim = readCameraAim(host);
  if (aim === null) return;
  const [x, y, z] = aim.at;
  let dx = aim.from ? aim.from[0] : boat[0]! - x;
  let dz = aim.from ? aim.from[1] : boat[2]! - z;
  const d = Math.hypot(dx, dz);
  if (d > 1e-6) {
    dx /= d;
    dz /= d;
  } else {
    dx = 1;
    dz = 0;
  }
  if (aim.turnDeg !== undefined && aim.turnDeg !== 0) {
    const t = (aim.turnDeg * Math.PI) / 180;
    const c = Math.cos(t);
    const s = Math.sin(t);
    [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
  }
  applied.position[0] = x + dx * aim.distanceM;
  applied.position[1] = aim.eyeY;
  applied.position[2] = z + dz * aim.distanceM;
  applied.lookAt[0] = x;
  applied.lookAt[1] = y;
  applied.lookAt[2] = z;
};
