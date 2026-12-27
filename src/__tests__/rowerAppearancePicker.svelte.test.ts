import { render, fireEvent } from '@testing-library/svelte';
import { describe, it, expect, vi } from 'vitest';

import RowerAppearancePicker from '../lib/ui/RowerAppearancePicker.svelte';
import {
  DEFAULT_ROWER_APPEARANCE,
  type RowerAppearancePreference,
} from '../lib/adapters/rowerAppearanceService';
import { HULL_PALETTE, TOP_PALETTE } from '../lib/scene/rowerAppearance';
import { APPEARANCE_KITS } from '../lib/scene/appearanceKits';

// #542 P1 Row screen: RowerAppearancePicker ported to Svelte, same DOM/testid.
describe('RowerAppearancePicker.svelte', () => {
  it('renders the disclosure with a row per appearance slot', () => {
    const { container } = render(RowerAppearancePicker, {
      appearance: DEFAULT_ROWER_APPEARANCE,
      onChange: vi.fn(),
    });
    expect(container.querySelector('details[data-testid="rower-appearance"]')).not.toBeNull();
    expect(container.querySelector('.rower-appearance-summary')?.textContent).toBe(
      'Rower appearance',
    );
    const rower = container.querySelector('details[data-testid="rower-appearance"]')!;
    const labels = Array.from(rower.querySelectorAll('.rower-appearance-label')).map((n) => n.textContent);
    // Default hat is 'none', so the hat-colour row is hidden.
    expect(labels).toEqual(['Top', 'Shorts', 'Shoes', 'Hair', 'Hairstyle', 'Hat']);
  });

  it('has a Boat group with the five scull slots (#650 FR2, AC1)', () => {
    const { container } = render(RowerAppearancePicker, {
      appearance: DEFAULT_ROWER_APPEARANCE,
      onChange: vi.fn(),
    });
    const boat = container.querySelector('details[data-testid="boat-appearance"]');
    expect(boat).not.toBeNull();
    expect(boat!.querySelector('.rower-appearance-summary')?.textContent).toBe('Boat appearance');
    const labels = Array.from(boat!.querySelectorAll('.rower-appearance-label')).map((n) => n.textContent);
    expect(labels).toEqual(['Hull', 'Hull underside', 'Riggers', 'Oar shafts', 'Oar blades', 'Blade pattern']);
    // FR9 — every swatch is named, and the authored default is the checked one.
    const hull = boat!.querySelector('[role="radiogroup"][aria-label="Hull"]')!;
    const swatches = Array.from(hull.querySelectorAll('[role="radio"]'));
    expect(swatches).toHaveLength(HULL_PALETTE.length);
    for (const s of swatches) expect(s.getAttribute('aria-label')).toBeTruthy();
    expect(hull.querySelector('[aria-checked="true"]')?.getAttribute('aria-label')).toBe('Ivory');
  });

  it('reports a boat swatch pick through onChange (#650 AC1)', async () => {
    const onChange = vi.fn();
    const { container } = render(RowerAppearancePicker, { appearance: DEFAULT_ROWER_APPEARANCE, onChange });
    const blade = container.querySelector('[role="radiogroup"][aria-label="Oar blades"] [aria-label="Oxford blue"]')!;
    await fireEvent.click(blade);
    expect(onChange).toHaveBeenCalledWith('oarBlade', 'oxford-blue');
  });

  it('offers the five blade patterns, and an accent row once one is picked (#1142 FR3)', async () => {
    const onChange = vi.fn();
    const plain = render(RowerAppearancePicker, { appearance: DEFAULT_ROWER_APPEARANCE, onChange });
    const group = plain.container.querySelector('[role="radiogroup"][aria-label="Blade pattern"]')!;
    const chips = Array.from(group.querySelectorAll('[role="radio"]'));
    expect(chips.map((c) => c.getAttribute('aria-label'))).toEqual(['Plain', 'Tip band', 'Stripe', 'Chevron', 'Quartered']);
    expect(plain.container.querySelector('[aria-label="Blade accent"]')).toBeNull();
    await fireEvent.click(chips[1]!);
    expect(onChange).toHaveBeenCalledWith('bladePattern', 'tipBand');
    plain.unmount();

    const tipped = render(RowerAppearancePicker, {
      appearance: { ...DEFAULT_ROWER_APPEARANCE, oarBlade: 'racing-green', bladePattern: 'tipBand', bladeAccent: 'white' },
      onChange,
    });
    const accent = tipped.container.querySelector('[role="radiogroup"][aria-label="Blade accent"]')!;
    expect(accent).not.toBeNull();
    await fireEvent.click(accent.querySelector('[aria-label="Sunburst"]')!);
    expect(onChange).toHaveBeenCalledWith('bladeAccent', 'sunburst');
    // The preview paints the accent only in the tip band.
    const preview = tipped.container.querySelector('[data-testid="blade-preview"]')!;
    expect(preview.getAttribute('data-pattern')).toBe('tipBand');
    const fills = Array.from(preview.querySelectorAll('g rect')).map((r) => r.getAttribute('fill'));
    expect(fills[0]).toBe('#1F4D35');
    expect(fills.slice(1).every((f) => f === '#F2F2F0')).toBe(true);
    expect(fills.length).toBeGreaterThan(1);
  });

  it('shows the hat-colour row only when a hat is worn', () => {
    const appearance: RowerAppearancePreference = { ...DEFAULT_ROWER_APPEARANCE, hat: 'cap' };
    const { container } = render(RowerAppearancePicker, { appearance, onChange: vi.fn() });
    const labels = Array.from(container.querySelectorAll('.rower-appearance-label')).map((n) =>
      n.textContent,
    );
    expect(labels).toContain('Hat colour');
  });

  it('reports a slot change when a swatch is picked', async () => {
    const onChange = vi.fn();
    const { container } = render(RowerAppearancePicker, {
      appearance: DEFAULT_ROWER_APPEARANCE,
      onChange,
    });
    // The first swatch row is "Top"; pick a colour other than the current one.
    const topRow = container.querySelector('.rower-appearance-swatches')!;
    const swatches = topRow.querySelectorAll('.rower-appearance-swatch');
    const target = TOP_PALETTE.find((o) => o.id !== DEFAULT_ROWER_APPEARANCE.top)!;
    const index = TOP_PALETTE.findIndex((o) => o.id === target.id);
    await fireEvent.click(swatches[index]!);
    expect(onChange).toHaveBeenCalledWith('top', target.id);
  });

  it('shows the Male / Female / Auto switch outside the collapsed disclosure (#672)', () => {
    const { container, getByRole } = render(RowerAppearancePicker, {
      appearance: DEFAULT_ROWER_APPEARANCE,
      onChange: vi.fn(),
      crew: 'female',
      onCrewChange: vi.fn(),
    });
    const female = getByRole('radio', { name: 'Female' });
    expect(female.getAttribute('aria-checked')).toBe('true');
    expect(getByRole('radio', { name: 'Male' }).getAttribute('aria-checked')).toBe('false');
    expect(getByRole('radio', { name: 'Auto' })).toBeTruthy();
    // A closed <details> hides its content from role queries, so the switch
    // must not live inside it.
    expect(container.querySelector('details')?.contains(female)).toBe(false);
  });

  it('reports a rower change when Male is picked (#672)', async () => {
    const onCrewChange = vi.fn();
    const { getByRole } = render(RowerAppearancePicker, {
      appearance: DEFAULT_ROWER_APPEARANCE,
      onChange: vi.fn(),
      crew: 'auto',
      onCrewChange,
    });
    await fireEvent.click(getByRole('radio', { name: 'Male' }));
    expect(onCrewChange).toHaveBeenCalledWith('male');
  });

  it('with the puppet crew: a timber and a trim to choose, and no hair on the wooden figure', () => {
    const { container, queryByRole } = render(RowerAppearancePicker, {
      appearance: DEFAULT_ROWER_APPEARANCE, onChange: vi.fn(), crew: 'female', onCrewChange: vi.fn(), puppet: true, onKit: vi.fn(),
    });
    const rower = container.querySelector('details[data-testid="rower-appearance"]')!;
    const labels = Array.from(rower.querySelectorAll('.rower-appearance-label')).map((n) => n.textContent);
    expect(labels).toEqual(['Timber', 'Top', 'Shorts', 'Shoes', 'Trim', 'Hat']);
    // The figure decides, not the first crews' Auto / Female / Male.
    expect(queryByRole('radio', { name: 'Auto' })).toBeNull();
  });

  it('with the puppet crew: a wooden, neutral, female or male rower, and hair for the last three', async () => {
    const onChange = vi.fn();
    const { container, getByRole } = render(RowerAppearancePicker, {
      appearance: { ...DEFAULT_ROWER_APPEARANCE, figure: 'neutral' }, onChange, puppet: true,
    });
    const rowers = getByRole('radiogroup', { name: 'Rower' });
    expect(Array.from(rowers.querySelectorAll('[role=radio]')).map((n) => n.textContent?.trim())).toEqual(['Wooden figure', 'Neutral', 'Female', 'Male']);
    expect(getByRole('radio', { name: 'Neutral' }).getAttribute('aria-checked')).toBe('true');
    const labels = Array.from(container.querySelectorAll('details[data-testid="rower-appearance"] .rower-appearance-label')).map((n) => n.textContent);
    expect(labels).toEqual(expect.arrayContaining(['Hair', 'Hairstyle']));
    await fireEvent.click(getByRole('radio', { name: 'Female' }));
    expect(onChange).toHaveBeenCalledWith('figure', 'female');
  });

  it('a matching kit sets every colour in one change, and shows which is worn', async () => {
    const onKit = vi.fn();
    const kit = APPEARANCE_KITS[1]!;
    const { getByRole } = render(RowerAppearancePicker, {
      appearance: { ...DEFAULT_ROWER_APPEARANCE, ...kit.colours }, onChange: vi.fn(), puppet: true, onKit,
    });
    const button = getByRole('button', { name: kit.label });
    expect(button.getAttribute('aria-pressed')).toBe('true');
    await fireEvent.click(getByRole('button', { name: APPEARANCE_KITS[2]!.label }));
    expect(onKit).toHaveBeenCalledWith(APPEARANCE_KITS[2]!.colours);
  });
});
