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
