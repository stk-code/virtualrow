import type { RideSceneOpts } from './rideSceneTypes';
import type { TelemetryHandles } from './telemetry';

interface BoatState {
  readonly world: ArrayLike<number>;
  readonly progress: number;
  readonly distanceMeters: number;
  readonly direction: number;
}

/** #1083 Phase 4 / #1418 FR1 — this frame's local-presence update; `strokeRate` only while the stroke clock has one. */
export const localPresenceUpdate = (
  boat: BoatState,
  speedMps: number,
  totalDistanceMeters: number,
  strokePhase: number,
  smoothedCadenceSpm: number,
): Parameters<NonNullable<RideSceneOpts['publishLocalPresence']>>[0] => ({
  distanceM: boat.distanceMeters,
  speedMps,
  routeM: boat.progress * totalDistanceMeters,
  dir: boat.direction === -1 ? -1 : 1,
  ...(smoothedCadenceSpm > 0 ? { strokeRate: smoothedCadenceSpm } : {}),
  strokePhase,
  driveRatio: 0.4,
});

interface CameraState {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly lookX: number;
  readonly lookY: number;
  readonly lookZ: number;
  readonly fov: number;
  readonly fovV: number;
  readonly fovH: number;
  /** From the route's ceiling probe; a non-finite value means open sky. */
  readonly ceiling: number;
}

/** The flat camera's pose, once per frame (#1186 FR5 publishes both angles). */
export const publishCameraTelemetry = (telemetry: TelemetryHandles, camera: CameraState): void => {
  telemetry.camera.x = camera.x;
  telemetry.camera.y = camera.y;
  telemetry.camera.z = camera.z;
  telemetry.camera.lookX = camera.lookX;
  telemetry.camera.lookY = camera.lookY;
  telemetry.camera.lookZ = camera.lookZ;
  telemetry.camera.fov = camera.fov;
  telemetry.camera.fovV = camera.fovV;
  telemetry.camera.fovH = camera.fovH;
  telemetry.camera.ceiling = Number.isFinite(camera.ceiling) ? camera.ceiling : null;
};

/** The rower's position and stroke, once per frame. */
export const publishRowerTelemetry = (
  telemetry: TelemetryHandles,
  boat: BoatState,
  cadence: number | undefined,
  strokePhase: number,
): void => {
  telemetry.pos.x = boat.world[0]!;
  telemetry.pos.y = boat.world[1]!;
  telemetry.pos.z = boat.world[2]!;
  telemetry.pos.progress = boat.progress;
  telemetry.crew.cadenceSpm = Math.max(0, cadence ?? 0);
  telemetry.crew.strokePhase = strokePhase;
};
