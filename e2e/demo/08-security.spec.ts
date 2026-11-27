/** Chapter 08 — Security and the audit trail (Kavya Menon · Dr. Karthik Rao · Anita Rao). Scenes 8.1–8.8. */
import { expect, test } from '@playwright/test';
import { PRIYA } from './lib/config';
import { Chapter, choose, click, fill, hold, readState, screenProbe, scrollTo, signInStaff, signOut } from './lib/director';

const BREAK_GLASS_REASON = 'Collapsed in the orthopaedic OPD with chest pain — need her cardiac history now';

test('08 · Security and the audit trail', async ({ browser }) => {
  const MRN = readState().priyaMrn as string; // Priya's own Patient ID — the seed may contain another "Priya Sharma"
  expect(MRN, 'Priya’s MRN from chapter 02').toBeTruthy();
  const { priyaId } = readState();
  expect(priyaId, 'Priya’s patient id from chapter 03').toBeTruthy();
  const ch = new Chapter(browser, '08-security');
  const page = await ch.open('/login');
  await ch.titleCard();

  await ch.scene('8.1', async () => {
    await signInStaff(page, 'reception', {
      wrongCodeFirst: true,
      onWrongCode: async () => {
        await expect(page.getByText(/incorrect|attempts? left/i).first()).toBeVisible();
        await hold(page, 2500);
      },
    });
    await expect(page).toHaveURL(/\/reception$/);
  });

  await ch.scene('8.2', async () => {
    await page.goto(`/doctor/patients/${priyaId}`);
    await expect(page).toHaveURL(/\/reception$/);
    await hold(page, 2000);
  });

  await ch.scene('8.3', async () => {
    await signOut(page);
    await signInStaff(page, 'orthopaedician');
    await expect(page).toHaveURL(/\/doctor$/);
    await fill(page.getByPlaceholder(/Search/).first(), PRIYA.name);
    await click(page.locator('li').filter({ hasText: MRN }).getByRole('button', { name: 'Open record', exact: true }));
    await expect(page.getByText('No access to this record')).toBeVisible();
    await hold(page, 2200);
  });

  await ch.scene('8.4', async () => {
    await fill(page.getByLabel('Emergency reason'), BREAK_GLASS_REASON);
    await click(page.getByRole('button', { name: /Break glass/ }));
    await expect(page.getByText('Chest X-ray').first()).toBeVisible();
    await hold(page, 2500);
  });

  await ch.scene('8.5', async () => {
    await signOut(page);
    await signInStaff(page, 'admin');
    const alerts = page.locator('.mb-card').filter({ has: page.getByRole('heading', { name: 'Alerts' }) });
    await expect(alerts).toContainText(/break/i);
    await scrollTo(alerts);
    await hold(page, 2500);
  });

  await ch.scene('8.6', async () => {
    await click(page.getByLabel('Main navigation').getByRole('link', { name: 'Audit log', exact: true }));
    const table = page.getByRole('table', { name: 'Audit events' });
    await expect(table).toBeVisible();
    await hold(page, 1500);
    await choose(page.getByLabel('Event type'), 'Break glass');
    await expect(table.getByText(BREAK_GLASS_REASON, { exact: false }).first()).toBeVisible();
    await hold(page, 2500);
    await choose(page.getByLabel('Event type'), 'Access denied');
    await hold(page, 2500);
  });

  await ch.sceneIfBuilt('8.7', screenProbe(page, 'Super Admin backups / integrations', /backup|integration/i, ['/admin/backups', '/admin/integrations', '/admin/settings']), async () => {
    await click(page.getByRole('link', { name: /backup|integration/i }).first());
    await hold(page, 3000);
  });

  await ch.scene('8.8', async () => {
    await ch.closingCard('MediBook HMS', 'One visit record · every department · every view audited');
  });

  await ch.finish();
});
