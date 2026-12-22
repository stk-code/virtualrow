/**
 * WebXR entry (#1418): the "Row in VR" switch, the in-tap session request,
 * and the engine presenting into the fake session. The first two cases need
 * no GPU; the third runs on a real WebGPU adapter against a fake session +
 * fake binding whose layer textures come from the real device
 * (playwright/mock-webxr.js).
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { expect, type Page, test } from '../fixtures/crash-watch';
import { GPU_RIDE_LAUNCH_OPTIONS, installRideHarness, pinTier, startDemoRide, waitForRideOutcome } from './helpers/engineRide';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mockWebXrPath = path.resolve(__dirname, '../mock-webxr.js');

// The GPU case needs WebGPU on; the extra Chrome args are harmless to the
// two no-GPU cases. Top-level: this Playwright refuses `test.use` inside a
// describe group.
test.use({ launchOptions: GPU_RIDE_LAUNCH_OPTIONS });

/** Loads the fake `navigator.xr` + fake binding before any app script. */
async function installWebXrMock(page: Page): Promise<void> {
  await page.addInitScript({ content: fs.readFileSync(mockWebXrPath, 'utf8') });
}

type FakeXrWindow = Window & {
  __fakeXr?: { requestSessionCalls: unknown[][] };
  __ROWER3D_XR_STATE?: { state?: string; eyeWidth?: number; eyeHeight?: number; eyes?: number; hud?: string };
};

test('the switch needs the flag and a headset-capable device', async ({ page }) => {
  await installRideHarness(page);
  await installWebXrMock(page);
  await page.goto('./');
  await page.waitForSelector('.route-map-info-overlay h2', { timeout: 15_000 });
  await expect(page.locator('[data-testid=vr-entry-checkbox]')).toHaveCount(0);

  await page.goto('./?gfx=xr');
  await page.waitForSelector('.route-map-info-overlay h2', { timeout: 15_000 });
  await expect(page.locator('[data-testid=vr-entry-checkbox]')).toBeVisible();
});

test('Start asks for the session inside the tap', async ({ page }) => {
  await installRideHarness(page);
  await installWebXrMock(page);
  await page.goto('./?gfx=xr');
  await page.waitForSelector('.route-map-info-overlay h2', { timeout: 15_000 });
  await page.check('[data-testid=vr-entry-checkbox]');
  await startDemoRide(page, { inApp: true });
  const calls = await page.evaluate(() => (window as FakeXrWindow).__fakeXr?.requestSessionCalls);
  expect(calls).toEqual([['immersive-vr', { requiredFeatures: ['webgpu'], optionalFeatures: ['layers'] }]]);
});

test.describe('the engine presents into the session', () => {
  test('draws once per eye and reports presenting', async ({ page }) => {
    test.setTimeout(180_000);
    await pinTier(page, 'basic');
    await installRideHarness(page);
    await installWebXrMock(page);
    await page.goto('./?review=1&gfx=xr');
    await page.waitForSelector('.route-map-info-overlay h2', { timeout: 15_000 });
    await page.check('[data-testid=vr-entry-checkbox]');
    await startDemoRide(page, { inApp: true });
    if ((await waitForRideOutcome(page, 60_000)) === 'fallback') {
      test.skip(true, 'needs WebGPU');
      return;
    }
    await expect
      .poll(() => page.evaluate(() => (window as FakeXrWindow).__ROWER3D_XR_STATE?.state), { timeout: 30_000 })
      .toBe('presenting');
    const state = await page.evaluate(() => (window as FakeXrWindow).__ROWER3D_XR_STATE);
    expect(state?.eyeWidth).toBe(640);
    expect(state?.hud).toBe('quad-layer');
    expect(state?.eyes).toBe(2);
  });
});
