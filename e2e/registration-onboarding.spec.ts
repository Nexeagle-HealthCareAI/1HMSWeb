import { test, expect, type Locator, type Page } from '@playwright/test';

// Sign-up and hospital onboarding, start to finish, with a TESTER number on the Dev server
// (1HMSAPI docs/TESTER-ACCOUNTS.md). The number is reset first, so this can run again and again:
//
//   reset the tester  ->  Register Now  ->  name + mobile + code (shown on the page, nothing is sent)
//   ->  clinic and location  ->  email and password  ->  signed in
//
// Follows the three-step registration, which the Dev build switches on (VITE_NEW_ONBOARDING in deploy-web.yml).
// No account exists until the last step: the number is proved with auth/signup/otp/*, and Start makes ONE call, auth/signup/complete, that
// creates the account and the clinic together (decision B26). The screens and this journey are unchanged; the Dev API needs those three calls.
//
// Needs E2E_BASE_URL plus E2E_TESTER_MOBILE and E2E_TESTER_RESET_KEY (see e2e/README.md); skipped without them.
// It runs in its own Playwright project ("onboarding"): no saved login, since it starts signed out.

const MOBILE = process.env.E2E_TESTER_MOBILE ?? '';
const RESET_KEY = process.env.E2E_TESTER_RESET_KEY ?? '';
const API_URL = (process.env.E2E_API_URL ?? 'https://1hms-dev-api.nexeagle.com').replace(/\/$/, '');
const PASSWORD = process.env.E2E_TESTER_PASSWORD ?? 'Tester@12345';

// The login layout renders its content twice (a phone tree and a desktop tree, one hidden by CSS).
const shown = (page: Page, locator: Locator) => locator.and(page.locator(':visible'));

test.describe('Registration and onboarding (tester number)', () => {
  test.skip(!MOBILE || !RESET_KEY, 'Set E2E_TESTER_MOBILE and E2E_TESTER_RESET_KEY to run the onboarding journey.');

  test.use({
    geolocation: { latitude: 26.0982, longitude: 87.9450 }, // Kishanganj, Bihar
    permissions: ['geolocation'],
  });

  test.beforeEach(async ({ request }) => {
    const reset = await request.post(`${API_URL}/internal/tester-accounts/reset`, {
      headers: { 'X-Tester-Key': RESET_KEY },
      data: { mobileNumber: MOBILE, dryRun: false },
    });
    expect(reset.status(), `tester reset answered ${reset.status()}: ${await reset.text()}`).toBe(200);
  });

  test('a new hospital admin signs up and reaches the app', async ({ page }) => {
    test.setTimeout(180_000);

    await page.goto('/login');
    await shown(page, page.getByRole('button', { name: 'Register Now' })).click();

    // Step 1. Name and mobile number; this tester picks the 'Admin' card, so no practice details are asked.
    const exact = (label: string) => page.getByLabel(label, { exact: true });
    await exact('Your full name').fill('Tester Admin');
    await page.getByRole('button', { name: /I only manage the clinic/ }).click();
    await exact('Mobile Number').fill(MOBILE);
    await page.getByRole('button', { name: 'Continue' }).click();
    // For a tester number the code comes back to the page.
    const code = page.getByTestId('dev-otp-code');
    await expect(code, 'the tester code is shown (is this number in STAFF_TESTER_MOBILES on Dev?)').toBeVisible({ timeout: 20_000 });
    await expect(code).toHaveText(/^\d{6}$/);
    await page.getByRole('button', { name: 'Use it' }).click();

    // Step 2. Clinic (the code verifies by itself once six digits are in). The pin comes from the browser's (faked) location;
    // the address is typed in case the lookup found none.
    const clinicName = exact('Hospital / clinic name');
    await expect(clinicName).toBeVisible({ timeout: 20_000 });
    await clinicName.fill('Tester Onboarding Hospital');
    await page.getByRole('button', { name: 'Hospital', exact: true }).click();
    await page.getByRole('button', { name: 'Use my current location' }).click();
    await expect(page.getByText(/(Location|Pin) captured/)).toBeVisible({ timeout: 20_000 });
    const address: [string, string][] = [
      ['Address', 'Station Road'],
      ['City', 'Kishanganj'],
      ['State', 'Bihar'],
      ['Pincode', '855107'],
    ];
    for (const [label, value] of address) {
      if (!(await exact(label).inputValue())) await exact(label).fill(value);
    }
    await page.getByRole('button', { name: 'Continue' }).click();

    // Step 3. Email and password.
    await exact('Email').fill(`tester+${MOBILE}@example.com`);
    await exact('Password').fill(PASSWORD);
    await exact('Confirm password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.getByText('Your workspace is ready')).toBeVisible({ timeout: 30_000 });

    // Signed in: off the login page and into the app (which screen depends on role and plan state).
    await expect(page).not.toHaveURL(/\/login/, { timeout: 30_000 });
    await expect(page).toHaveURL(/\/(admin|dashboard|appointment-dashboard|subscription|configuration|profile)/);
  });
});
