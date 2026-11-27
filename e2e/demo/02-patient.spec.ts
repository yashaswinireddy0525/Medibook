/** Chapter 02 — Priya joins MediBook (Patient · Priya Sharma, new). Scenes 2.1–2.7 of docs/demo-script.md. */
import { expect, test } from '@playwright/test';
import { PRIYA } from './lib/config';
import { Chapter, choose, click, fill, hold, logSize, otpFor, saveState, screenProbe, scrollTo } from './lib/director';

test('02 · Priya joins MediBook', async ({ browser }) => {
  const ch = new Chapter(browser, '02-patient');
  const page = await ch.open('/login');
  await ch.titleCard();

  await ch.scene('2.1', async () => {
    await click(page.getByRole('tab', { name: 'Patient', exact: true }));
    await click(page.getByRole('link', { name: 'Get my Patient ID', exact: true }));
    await fill(page.getByLabel('Full name'), PRIYA.name);
    await choose(page.getByLabel('Gender'), PRIYA.gender);
    await fill(page.getByLabel('Date of birth'), PRIYA.dateOfBirth);
    await fill(page.getByLabel('Mobile number'), PRIYA.phone);
    await fill(page.getByLabel('Email'), PRIYA.email);
    await hold(page, 600);
  });

  await ch.scene('2.2', async () => {
    const mark = logSize();
    await click(page.getByRole('button', { name: 'Create account', exact: true }));
    const code = await otpFor(PRIYA.email, mark);
    await fill(page.locator('input.mb-otp'), code);
    await click(page.getByRole('button', { name: /Verify/ }));
    await expect(page.getByText('You’re all set')).toBeVisible();
    const mrn = (await page.locator('.mb-idhl__value, [class*="id"] strong').first().textContent().catch(() => null)) ?? '';
    const me = await (await page.request.get('/api/auth/me')).json();
    saveState({ priyaMrn: me.user.mrn ?? mrn.trim() });
    await hold(page, 2500);
  });

  await ch.scene('2.3', async () => {
    await click(page.getByRole('button', { name: 'Go to my dashboard', exact: true }));
    await expect(page).toHaveURL(/\/patient$/);
    await expect(page.getByText('Your Patient ID', { exact: true })).toBeVisible();
    await hold(page, 2500);
  });

  await ch.scene('2.4', async () => {
    const input = page.locator('#mb-chat-input');
    await fill(input, 'I get chest tightness on the stairs — I need a cardiologist');
    await click(page.getByRole('button', { name: 'Send', exact: true }));
    await expect(page.getByRole('group', { name: /with Dr\./ }).first()).toBeVisible();
    await hold(page, 3000);
  });

  await ch.scene('2.5', async () => {
    await click(page.getByRole('link', { name: 'Find a doctor', exact: true }).first());
    await click(page.getByRole('group', { name: 'Department' }).getByRole('button', { name: 'Cardiology', exact: true }));
    await expect(page.getByText('Dr. Ananya Iyer').first()).toBeVisible();
    await hold(page, 1500);
    await scrollTo(page.getByText('Dr. Rohan Desai').first());
    await hold(page, 1500);
  });

  await ch.scene('2.6', async () => {
    await click(page.getByRole('link', { name: 'My appointments', exact: true }).first());
    await click(page.getByRole('button', { name: 'Add a family member', exact: true }));
    const modal = page.getByRole('dialog');
    await fill(modal.getByLabel('Full name'), 'Mohan Sharma');
    await choose(modal.getByLabel('Gender'), 'Male');
    await fill(modal.getByLabel('Date of birth'), '1958-07-02');
    await fill(modal.getByLabel('Relationship'), 'Father');
    await click(modal.getByRole('button', { name: 'Add member', exact: true }));
    await expect(modal).toBeHidden();
    await scrollTo(page.getByText('Mohan Sharma').first());
    await hold(page, 2000);
  });

  await ch.sceneIfBuilt('2.7', screenProbe(page, 'patient data download / data-request', /my data|download|privacy|data request/i, ['/patient/data', '/patient/privacy', '/patient/data-requests']), async () => {
    await click(page.getByRole('link', { name: /my data|download|privacy|data request/i }).first());
    await hold(page, 3000);
  });

  await ch.finish();
});
