/** Chapter 04 — The cardiology consultation (Doctor · Dr. Ananya Iyer). Scenes 4.1–4.8 of docs/demo-script.md. */
import { expect, test } from '@playwright/test';
import { PRIYA, STAFF } from './lib/config';
import { Chapter, choose, click, fill, hold, saveState, scrollTo, scrollTop, signInStaff, readState } from './lib/director';

export const DIAGNOSIS = 'Stable angina — suspected, for evaluation';
export const REFERRAL_REASON = 'Low-salt, low-fat diet plan for suspected angina and raised cholesterol';

test('04 · The cardiology consultation', async ({ browser }) => {
  const MRN = readState().priyaMrn as string; // Priya's own Patient ID — the seed may contain another "Priya Sharma"
  expect(MRN, 'Priya’s MRN from chapter 02').toBeTruthy();
  const ch = new Chapter(browser, '04-doctor');

  // Off camera: if Dr. Iyer still has a seeded patient in consultation, finish it so Priya can be called in.
  const prep = await ch.hidden();
  await signInStaff(prep, 'cardiologist');
  const markDone = prep.getByRole('button', { name: 'Mark done', exact: true });
  if (await markDone.isVisible().catch(() => false)) {
    await markDone.click();
    await expect(markDone).toBeHidden();
  }

  // The reception board (right pane in 4.2) is signed in before the chapter starts.
  const desk = await ch.window('reception');
  await signInStaff(desk, 'reception');
  await click(desk.getByRole('group', { name: 'Filter by department' }).getByRole('button', { name: 'Cardiology', exact: true }));
  await click(desk.locator('.mb-docboard').filter({ hasText: 'Ananya Iyer' }));

  const page = await ch.open('/login');
  await ch.titleCard();

  await ch.scene('4.1', async () => {
    await signInStaff(page, 'cardiologist');
    await expect(page).toHaveURL(/\/doctor$/);
    await scrollTo(page.getByRole('row').filter({ hasText: MRN }).first());
    await hold(page, 2000);
  });

  await ch.split('4.2', { left: page, leftLabel: 'Dr. Iyer · doctor dashboard', right: desk, rightLabel: 'Kavya · reception live board' }, async () => {
    await hold(page, 800);
    await click(page.getByRole('row').filter({ hasText: MRN }).first().getByRole('button', { name: 'Start consult', exact: true }));
    await expect(page).toHaveURL(/\/doctor\/visits\//);
    await expect(desk.locator('.mb-docboard').filter({ hasText: 'Ananya Iyer' })).toContainText(/In consultation/i);
    await hold(page, 2000);
  });
  saveState({ cardioVisitUrl: new URL(page.url()).pathname });

  await ch.scene('4.3', async () => {
    await click(page.getByRole('button', { name: 'Update allergies', exact: true }));
    const modal = page.getByRole('dialog');
    await fill(modal.getByLabel('Known allergies'), 'Penicillin (rash)');
    await click(modal.getByRole('button', { name: 'Save', exact: true }));
    await expect(modal).toBeHidden();
    await hold(page, 1500);
  });

  await ch.scene('4.4', async () => {
    await scrollTop(page);
    await fill(page.getByLabel('Complaint'), 'Chest tightness on climbing two flights of stairs for 3 weeks; settles with rest');
    await fill(page.getByLabel('Findings'), 'BP 146/92, pulse 84 regular, SpO2 98%. Heart sounds normal, no murmur.');
    await fill(page.getByLabel('Diagnosis'), DIAGNOSIS);
    await fill(page.getByLabel('Advice'), 'Avoid heavy exertion until reviewed. Walk 20 minutes daily. Review with ECG and X-ray.');
    await click(page.getByRole('button', { name: 'Save notes', exact: true }));
    await expect(page.getByText(/Last saved/)).toBeVisible();
    await hold(page, 1200);
  });

  const orders = page.getByRole('table', { name: 'Orders on this visit' });
  await ch.scene('4.5', async () => {
    await click(page.getByRole('tab', { name: /Lab & radiology/ }));
    const test = page.getByLabel('Test or scan (service catalogue)');
    await choose(test, 'ECG (12-lead)');
    await fill(page.getByLabel('Indication (optional)'), 'Exertional chest tightness — rule out ischaemia');
    await click(page.getByRole('button', { name: 'Place order', exact: true }));
    await expect(orders.getByText('ECG (12-lead)')).toBeVisible();
    await choose(test, 'Chest X-ray (PA view)');
    await click(page.getByRole('button', { name: 'Place order', exact: true }));
    await expect(orders.getByText('Chest X-ray (PA view)')).toBeVisible();
    await scrollTo(orders);
    await hold(page, 1500);
    await scrollTop(page);
  });

  await ch.scene('4.6', async () => {
    await click(page.getByRole('tab', { name: /Prescription/ }));
    const med = page.getByLabel('Medicine', { exact: true });
    await fill(med.nth(0), 'Atorvastatin 10 mg');
    await fill(page.getByLabel('Dose').nth(0), '1 tablet');
    await fill(page.getByLabel('Frequency').nth(0), '0-0-1');
    await fill(page.getByLabel('Days').nth(0), '10');
    await fill(page.getByLabel('Instructions').nth(0), 'After dinner');
    await click(page.getByRole('button', { name: '+ Add medicine', exact: true }));
    await fill(med.nth(1), 'Aspirin 75 mg');
    await fill(page.getByLabel('Dose').nth(1), '1 tablet');
    await fill(page.getByLabel('Frequency').nth(1), '1-0-0');
    await fill(page.getByLabel('Days').nth(1), '10');
    await fill(page.getByLabel('Instructions').nth(1), 'After breakfast');
    await click(page.getByRole('button', { name: 'Save prescription', exact: true }));
    await expect(orders.getByText('Atorvastatin 10 mg')).toBeVisible();
    await hold(page, 1200);
  });

  await ch.scene('4.7', async () => {
    await scrollTop(page);
    await click(page.getByRole('tab', { name: /Referral/ }));
    await choose(page.getByLabel('Department'), 'Nutrition');
    // The doctor picker is a combobox that shows each doctor's live status.
    await click(page.getByRole('combobox', { name: 'Doctor (optional)' }));
    await click(page.getByRole('option', { name: new RegExp(STAFF.nutritionist.name) }));
    await fill(page.getByLabel('Reason for referral'), REFERRAL_REASON);
    await click(page.getByRole('button', { name: 'Send referral', exact: true }));
    await expect(orders.getByText(/Referral to/)).toBeVisible();
    await scrollTo(orders);
    await hold(page, 1800);
  });

  await ch.scene('4.8', async () => {
    await scrollTop(page);
    await click(page.getByRole('button', { name: 'Complete visit', exact: true }));
    await click(page.getByRole('dialog').getByRole('button', { name: 'Complete visit', exact: true }));
    await expect(page.getByText(/Read only/)).toBeVisible();
    await scrollTo(page.getByText('Charges on this visit'));
    await hold(page, 2500);
  });

  await ch.finish();
});
