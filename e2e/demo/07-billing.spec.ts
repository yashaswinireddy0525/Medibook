/** Chapter 07 — One bill and the accounts (Kavya Menon at the counter · Farah Khan, Accounts). Scenes 7.1–7.8. */
import { expect, test } from '@playwright/test';
import { PRIYA } from './lib/config';
import { Chapter, click, fill, highlight, hold, scrollTo, scrollTop, signInStaff, signOut, readState } from './lib/director';

test('07 · One bill and the accounts', async ({ browser }) => {
  const MRN = readState().priyaMrn as string; // Priya's own Patient ID — the seed may contain another "Priya Sharma"
  expect(MRN, 'Priya’s MRN from chapter 02').toBeTruthy();
  const ch = new Chapter(browser, '07-billing');
  const page = await ch.open('/login');
  await ch.titleCard();

  await ch.scene('7.1', async () => {
    await signInStaff(page, 'reception');
    await click(page.getByLabel('Main navigation').getByRole('link', { name: 'Billing counter', exact: true }));
    await expect(page.getByText('Unpaid bills').first()).toBeVisible();
    await hold(page, 2500);
  });

  await ch.scene('7.2', async () => {
    await fill(page.getByPlaceholder('Search patient ID, name or phone'), PRIYA.name);
    await click(page.getByRole('row').filter({ hasText: MRN }).first());
    await expect(page).toHaveURL(/\/billing\/patients\//);
    await expect(page.getByRole('heading', { name: 'Bills' })).toBeVisible();
    await hold(page, 2200);
  });

  await ch.scene('7.3', async () => {
    const cardio = page.getByRole('row').filter({ hasText: 'Cardiology' }).first();
    await click(cardio.getByRole('button', { name: 'View', exact: true }));
    const modal = page.getByRole('dialog');
    await expect(modal.getByText('Chest X-ray (PA view)')).toBeVisible();
    await hold(page, 3500);
    await click(modal.getByRole('button', { name: 'Close', exact: true }));
  });

  await ch.scene('7.4', async () => {
    const boxes = page.getByRole('checkbox', { name: /^Pay / });
    const n = await boxes.count();
    for (let i = 0; i < n; i++) {
      await highlight(boxes.nth(i));
      await boxes.nth(i).check();
    }
    const upi = page.getByRole('radio', { name: /^UPI / });
    await highlight(upi);
    await upi.check();
    await fill(page.getByLabel('UPI transaction ID'), '432918765012');
    await click(page.getByRole('button', { name: /^Record ₹.* by UPI$/ }));
    await expect(page.getByRole('dialog').getByText('Payment recorded')).toBeVisible();
    await hold(page, 2500);
    await click(page.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }));
  });

  await ch.scene('7.5', async () => {
    await click(page.getByLabel('Main navigation').getByRole('link', { name: 'Close the day', exact: true }));
    await expect(page.getByRole('heading', { name: 'Expected by method' })).toBeVisible();
    await hold(page, 1500);
    await scrollTo(page.getByText('Count the cash drawer').first());
    await hold(page, 1500);
  });

  await ch.scene('7.6', async () => {
    await signOut(page);
    await signInStaff(page, 'accounts');
    await expect(page).toHaveURL(/\/accounts$/);
    await click(page.getByRole('group', { name: 'Quick ranges' }).getByRole('button', { name: 'Today', exact: true }));
    await scrollTo(page.getByText('Revenue by department').first(), 'start');
    await hold(page, 3000);
  });

  await ch.scene('7.7', async () => {
    await scrollTo(page.getByText('Selling price vs purchase price of medicines dispensed.').first());
    await hold(page, 1800);
    await scrollTo(page.getByText('Visits by department').first());
    await hold(page, 1500);
    await scrollTo(page.getByText('Collections by method').first());
    await hold(page, 1500);
  });

  await ch.scene('7.8', async () => {
    await click(page.getByRole('group', { name: 'Quick ranges' }).getByRole('button', { name: 'Last 30 days', exact: true }));
    const card = page.locator('.mb-card').filter({ has: page.getByRole('heading', { name: 'Refunds to approve' }) });
    await scrollTo(card);
    await hold(page, 1200);
    const approve = card.getByRole('button', { name: 'Approve', exact: true }).first();
    if (await approve.isVisible().catch(() => false)) {
      await click(approve);
      await hold(page, 1500);
    } else {
      await hold(page, 1500);
    }
    await scrollTop(page);
  });

  await ch.finish();
});
