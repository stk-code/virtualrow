/**
 * `eave-shadow` (docs/graphics-roadmap.md) — the soft shadow under a roof's
 * overhang. A real eave or cornice projects and keeps the top of the wall
 * under it in shade whatever the sun; the kit's walls met their roofs with
 * no such line and the roofs read as set on top. On a wall the decoder
 * marked (`markWallEaves`, `d` metres below its eave), the shader darkens
 * the wall by `eaveShadow(d)`: `strength` at the eave, easing out over
 * `depthM`. Above the eave (a gable's triangle) nothing. Pure; the WGSL is
 * the same.
 */
export const EAVE_SHADOW = {
  /** How much darker the wall is right under the eave. */
  strength: 0.32,
  /** How far down the wall the shade reaches (m). */
  depthM: 0.55,
} as const;

/** How much to darken a wall `d` metres below its eave. */
export const eaveShadow = (d: number): number => {
  if (d < 0 || d >= EAVE_SHADOW.depthM) return 0;
  const t = d / EAVE_SHADOW.depthM;
  return EAVE_SHADOW.strength * (1 - t) * (1 - t);
};

export const EAVE_SHADOW_WGSL = /* wgsl */ `
// \`eave-shadow\` — see \`scenery/eaveShadow.ts\`.
fn eaveShadow(d: f32) -> f32 {
  let t = clamp(d / ${EAVE_SHADOW.depthM.toFixed(4)}, 0.0, 1.0);
  return select(${EAVE_SHADOW.strength.toFixed(4)} * (1.0 - t) * (1.0 - t), 0.0, d < 0.0);
}
`;
