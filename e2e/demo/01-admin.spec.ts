/** Chapter 01 — Hospital setup (Admin · Anita Rao). Scenes 1.1–1.8 of docs/demo-script.md. */
import { expect, test } from '@playwright/test';
import { Chapter, choose, click, fill, hold, screenProbe, scrollTo, signInStaff, signOut } from './lib/director';

test('01 · Hospital setup', async ({ browser }) => {
  const ch = new Chapter(browser, '01-admin');
  const page = await ch.open('/login');
  await ch.titleCard();

  await ch.scene('1.1', async () => {
    await signInStaff(page, 'admin');
    await expect(page).toHaveURL(/\/admin$/);
  });

  await ch.scene('1.2', async () => {
    await expect(page.getByText('Hospital setup')).toBeVisible();
    await hold(page, 2500);
  });

  await ch.scene('1.3', async () => {
    await click(page.getByLabel('Main navigation').getByRole('link', { name: 'Staff & roles', exact: true }));
    await expect(page.getByRole('heading', { name: 'All staff' })).toBeVisible();
    await hold(page, 1200);
    await click(page.getByRole('button', { name: 'Add staff', exact: true }));
    const modal = page.getByRole('dialog');
    await fill(modal.getByLabel('Full name'), 'Nisha Verma');
    await fill(modal.getByLabel('Work email'), 'nisha.verma@medibook.local');
    await choose(modal.getByLabel('Role'), 'Receptionist');
    await choose(modal.getByLabel('Department'), 'Front Office');
    await click(modal.getByRole('button', { name: 'Create & send invite', exact: true }));
    await expect(modal).toBeHidden();
    await expect(page.getByText('Nisha Verma').first()).toBeVisible();
    await scrollTo(page.getByText('Nisha Verma').first());
    await hold(page, 1500);
  });

  await ch.scene('1.4', async () => {
    await click(page.getByLabel('Main navigation').getByRole('link', { name: 'Departments', exact: true }));
    const row = page.getByRole('table', { name: 'Departments' }).getByRole('row').filter({ hasText: 'Cardiology' }).first();
    await click(row);
    await expect(page.getByRole('link', { name: 'Manage its doctors and schedules', exact: true })).toBeVisible();
    await hold(page, 1800);
  });

  await ch.scene('1.5', async () => {
    await click(page.getByLabel('Main navigation').getByRole('link', { name: 'Doctors & schedules', exact: true }));
    await choose(page.getByLabel('Filter by department'), 'Cardiology');
    await click(page.getByRole('table', { name: 'Doctors' }).getByRole('row').filter({ hasText: 'Ananya Iyer' }).first());
    await expect(page.getByText('Weekly schedule')).toBeVisible();
    await hold(page, 1200);
    await scrollTo(page.getByText('Weekly schedule'));
    await hold(page, 1500);
    await scrollTo(page.getByText('Leaves', { exact: true }).first());
    await hold(page, 1500);
  });

  await ch.scene('1.6', async () => {
    await click(page.getByLabel('Main navigation').getByRole('link', { name: 'Prices & tax', exact: true }));
    await click(page.getByRole('tab', { name: /Lab tests/ }));
    const list = page.getByRole('table', { name: 'Price list' });
    await scrollTo(list.getByRole('row').filter({ hasText: 'ECG (12-lead)' }).first());
    await hold(page, 1500);
    await click(page.getByRole('tab', { name: /Scans/ }));
    await scrollTo(list.getByRole('row').filter({ hasText: 'Chest X-ray (PA view)' }).first());
    await hold(page, 1500);
  });

  await ch.sceneIfBuilt('1.7', screenProbe(page, 'consent / data-request', /consent|data request|privacy|DPDP/i, ['/admin/consents', '/admin/data-requests', '/admin/privacy']), async () => {
    await click(page.getByRole('link', { name: /consent|data request|privacy|DPDP/i }).first());
    await hold(page, 3000);
  });

  await ch.scene('1.8', async () => {
    await signOut(page);
    await hold(page, 800);
  });

  await ch.finish();
});
