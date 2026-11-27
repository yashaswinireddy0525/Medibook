/** Chapter 06 — Nutrition referral and pharmacy (Dr. Sneha Kulkarni · Suresh Babu). Scenes 6.1–6.6 of docs/demo-script.md. */
import { expect, test } from '@playwright/test';
import { PRIYA, STAFF } from './lib/config';
import { Chapter, choose, click, fill, hold, scrollTo, scrollTop, signInStaff, signOut, readState } from './lib/director';

test('06 · Nutrition referral and pharmacy', async ({ browser }) => {
  const MRN = readState().priyaMrn as string; // Priya's own Patient ID — the seed may contain another "Priya Sharma"
  expect(MRN, 'Priya’s MRN from chapter 02').toBeTruthy();
  const PRIYA_ID = readState().priyaId as string;
  expect(PRIYA_ID, 'Priya’s patient id from chapter 03').toBeTruthy();
  const ch = new Chapter(browser, '06-care-team');

  // Off camera: if the nutritionist has a seeded patient in consultation, finish it so Priya can be called in.
  const prep = await ch.hidden();
  await signInStaff(prep, 'nutritionist');
  const markDone = prep.getByRole('button', { name: 'Mark done', exact: true });
  if (await markDone.isVisible().catch(() => false)) {
    await markDone.click();
    await expect(markDone).toBeHidden();
  }

  const page = await ch.open('/login');
  await ch.titleCard();
  const referrals = page.locator('.mb-card').filter({ has: page.getByRole('heading', { name: 'Referrals to you' }) });

  await ch.scene('6.1', async () => {
    await signInStaff(page, 'nutritionist');
    await expect(page).toHaveURL(/\/doctor$/);
    await scrollTo(referrals.locator('li, tr').filter({ hasText: PRIYA.name }).first());
    await hold(page, 2200);
  });

  await ch.scene('6.2', async () => {
    // This list shows names only (the seed may hold another "Priya Sharma"): open the entry whose record is Priya's.
    const entries = referrals.locator('li, tr').filter({ hasText: PRIYA.name });
    const count = await entries.count();
    for (let i = 0; i < count; i++) {
      await click(entries.nth(i).getByRole('button', { name: 'Timeline', exact: true }));
      await page.waitForURL(/\/doctor\/patients\//);
      if (page.url().includes(PRIYA_ID)) break;
      await page.goBack();
    }
    await expect(page).toHaveURL(new RegExp(PRIYA_ID));
    await expect(page.getByText('Chest X-ray').first()).toBeVisible();
    await hold(page, 1500);
    const events = page.locator('.mb-timeline li');
    const n = Math.min(await events.count(), 8);
    for (let i = 1; i < n; i += 2) await scrollTo(events.nth(i));
    await hold(page, 1200);
  });

  // Off camera: Priya walks over to the nutrition OPD — reception issues her token.
  await ch.offCamera(async () => {
    const desk = await ch.hidden();
    await signInStaff(desk, 'reception');
    await desk.getByRole('button', { name: 'New walk-in', exact: true }).click();
    const modal = desk.getByRole('dialog');
    await modal.getByLabel('Patient').fill(PRIYA.name);
    await modal.getByRole('list', { name: 'Matching patients' }).getByRole('button', { name: new RegExp(MRN) }).first().click();
    const doctor = modal.getByLabel('Doctor');
    await doctor.selectOption((await doctor.locator('option', { hasText: STAFF.nutritionist.name }).first().getAttribute('value'))!);
    await modal.getByLabel('Complaint (optional)').fill('Referred by cardiology for a diet plan');
    await modal.getByRole('button', { name: 'Issue token', exact: true }).click();
    await expect(modal.getByText('Walk-in registered')).toBeVisible();
    await page.goto('/doctor');
    await expect(page.getByRole('row').filter({ hasText: MRN }).getByRole('button', { name: 'Start consult', exact: true })).toBeVisible();
  });

  await ch.scene('6.3', async () => {
    await click(page.getByRole('row').filter({ hasText: MRN }).getByRole('button', { name: 'Start consult', exact: true }));
    await expect(page.getByText(`Referred by ${STAFF.cardiologist.name}`)).toBeVisible();
    await hold(page, 1500);
    await fill(page.getByLabel('Diagnosis'), 'Raised cholesterol, overweight (BMI 27) — dietary management');
    await fill(page.getByLabel('Advice'), '1500 kcal DASH diet, salt under 5 g a day, no fried snacks. Review in 4 weeks.');
    await click(page.getByRole('button', { name: 'Save notes', exact: true }));
    await expect(page.getByText(/Last saved/)).toBeVisible();
    await scrollTop(page);
    await click(page.getByRole('button', { name: 'Complete visit', exact: true }));
    await click(page.getByRole('dialog').getByRole('button', { name: 'Complete visit', exact: true }));
    await expect(page.getByText(/Read only/)).toBeVisible();
    await hold(page, 1200);
  });

  await ch.scene('6.4', async () => {
    await signOut(page);
    await signInStaff(page, 'pharmacist');
    await expect(page).toHaveURL(/\/pharmacy$/);
    await expect(page.getByRole('row').filter({ hasText: MRN }).first()).toBeVisible();
    await hold(page, 1200);
    await scrollTo(page.getByText('Stock alerts').first());
    await hold(page, 1500);
    await scrollTop(page);
  });

  await ch.scene('6.5', async () => {
    await click(page.getByRole('row').filter({ hasText: MRN }).first().getByRole('button', { name: 'Dispense', exact: true }));
    await expect(page.getByRole('heading', { name: 'Dispense prescription' })).toBeVisible();
    await hold(page, 2200);
    await click(page.getByRole('button', { name: 'Dispense in full', exact: true }));
    await expect(page).toHaveURL(/\/pharmacy$/);
    await hold(page, 1000);
  });

  await ch.scene('6.6', async () => {
    await click(page.getByLabel('Main navigation').getByRole('link', { name: 'Stock', exact: true }));
    await fill(page.getByPlaceholder('Search medicine or code'), 'Atorvastatin');
    await click(page.getByRole('row').filter({ hasText: 'Atorvastatin 10 mg' }).first().getByRole('button', { name: 'Stock in', exact: true }));
    await scrollTo(page.getByText('Recent movements').first());
    await hold(page, 2500);
  });

  await ch.finish();
});

void choose;
