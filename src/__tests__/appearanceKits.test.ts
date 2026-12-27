import { describe, expect, it } from 'vitest';
import { DEFAULT_ROWER_APPEARANCE, sanitizeAppearance } from '../lib/adapters/rowerAppearanceService';
import { APPEARANCE_KITS, kitOf } from '../lib/scene/appearanceKits';
import { BODY_PALETTE, TRIM_PALETTE, resolveFigureColors } from '../lib/scene/rowerAppearance';
import { hexToRgba, paletteFromPreference, srgbToLinear } from '../lib/renderer/plan/crewPalette';
import { figureFor, fleetKitPreference } from '../lib/renderer/plan/fleetKit';

const apart = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
const srgb = (hex: string) => hexToRgba(hex);

describe('matching kits', () => {
  it.each(APPEARANCE_KITS.map((k) => [k.id, k] as const))('%s: every colour is one the picker offers', (_id, kit) => {
    const worn = { ...DEFAULT_ROWER_APPEARANCE, ...kit.colours };
    // Sanitising swaps an id no palette has for the default.
    expect(sanitizeAppearance(worn)).toEqual(worn);
    expect(kitOf(worn)?.id).toBe(kit.id);
    expect(kitOf({ ...worn, top: worn.top === 'navy' ? 'red' : 'navy' })).toBeUndefined();
  });

  it.each(APPEARANCE_KITS.map((k) => [k.id, k] as const))('%s: the trim shows on the shirt, and the shirt on the figure', (_id, kit) => {
    const p = paletteFromPreference({ ...DEFAULT_ROWER_APPEARANCE, ...kit.colours });
    const top = [srgbToLinear(p.top[0]), srgbToLinear(p.top[1]), srgbToLinear(p.top[2])];
    expect(apart(p.trim!, top)).toBeGreaterThan(0.15);
    expect(apart(p.body!, top)).toBeGreaterThan(0.05);
  });

  it('starts from the first, which is the look as built', () => {
    expect(kitOf(DEFAULT_ROWER_APPEARANCE)).toBeUndefined(); // the hat colour differs until a hat is worn
    expect(APPEARANCE_KITS[0]!.colours.body).toBe(DEFAULT_ROWER_APPEARANCE.body);
    expect(APPEARANCE_KITS[0]!.colours.trim).toBe(DEFAULT_ROWER_APPEARANCE.trim);
  });
});

describe('the figure\u2019s colours', () => {
  it.each(BODY_PALETTE.map((b) => [b.id, b] as const))('%s: its joints show', (_id, body) => {
    expect(apart(srgb(body.hex), srgb(body.joints))).toBeGreaterThan(0.25);
  });

  it('an old stored choice gets the default figure and trim', () => {
    const old: Partial<typeof DEFAULT_ROWER_APPEARANCE> = { ...DEFAULT_ROWER_APPEARANCE };
    delete old.body;
    delete old.trim;
    expect(sanitizeAppearance(old)).toEqual(DEFAULT_ROWER_APPEARANCE);
    expect(resolveFigureColors({ body: 'nope', trim: 'nope' })).toEqual({ body: BODY_PALETTE[0]!.hex, joints: BODY_PALETTE[0]!.joints, trim: TRIM_PALETTE[0]!.hex });
  });

  it('others row in timbers of their own, the same one every frame', () => {
    const bodies = new Set(Array.from({ length: 40 }, (_, i) => fleetKitPreference(i * 7919).body));
    expect(bodies.size).toBeGreaterThan(4);
    expect(figureFor(77)).toBe(figureFor(77));
    expect(figureFor(77).body).toBeDefined();
  });
});
