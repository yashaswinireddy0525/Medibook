/** Chapter 03 — Front desk and the live board (Receptionist · Kavya Menon). Scenes 3.1–3.7 of docs/demo-script.md. */
import { expect, test, type Page } from '@playwright/test';
import { PRIYA, STAFF } from './lib/config';
import { Chapter, choose, click, fill, hold, readState, saveState, scrollTo, signInPatient, signInStaff } from './lib/director';

const todayIST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const addDays = (key: string, n: number) => new Date(Date.parse(`${key}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Dr. Iyer's first slot Priya can book (today if any, else the next day with one) — read through the portal API. */
async function nextFreeSlot(priya: Page) {
  const doctors = (await (await priya.request.get('/api/scheduling/doctors')).json()).doctors as { id: string; name: string }[];
  const iyer = doctors.find((d) => d.name === STAFF.cardiologist.name)!;
  for (let i = 0; i < 14; i++) {
    const date = addDays(todayIST(), i);
    const r = await (await priya.request.get(`/api/scheduling/doctors/${iyer.id}/slots?date=${date}`)).json();
    const slot = (r.slots as { start: string; bookable: boolean }[]).find((s) => s.bookable);
    if (slot) return { doctorId: iyer.id, date, start: slot.start };
  }
  throw new Error('Dr. Iyer has no free slot in the next 14 days');
}

test('03 · Front desk and the live board', async ({ browser }) => {
  const MRN = readState().priyaMrn as string; // Priya's own Patient ID — the seed may contain another "Priya Sharma"
  expect(MRN, 'Priya’s MRN from chapter 02').toBeTruthy();
  const ch = new Chapter(browser, '03-reception');

  // Priya's own window (left pane in 3.4) signs in before the chapter starts — off camera.
  const priya = await ch.window('priya');
  await signInPatient(priya, PRIYA.email);
  const free = await nextFreeSlot(priya);
  const bookingToday = free.date === todayIST();
  await priya.goto('/patient/doctors');
  await click(priya.getByRole('group', { name: 'Department' }).getByRole('button', { name: 'Cardiology', exact: true }));
  const iyerSlots = priya.getByRole('group', { name: new RegExp(`with ${STAFF.cardiologist.name}`) });
  if (!bookingToday) await click(iyerSlots.getByRole('button', { name: /Next free/ }));
  await expect(iyerSlots.getByRole('button').first()).toBeVisible();

  const page = await ch.open('/login');
  await ch.titleCard();

  await ch.scene('3.1', async () => {
    await signInStaff(page, 'reception');
    await expect(page).toHaveURL(/\/reception$/);
  });

  await ch.scene('3.2', async () => {
    await expect(page.locator('.mb-docboard').first()).toBeVisible();
    await hold(page, 3000);
  });

  await ch.scene('3.3', async () => {
    await click(page.getByRole('group', { name: 'Filter by department' }).getByRole('button', { name: 'Cardiology', exact: true }));
    await click(page.locator('.mb-docboard').filter({ hasText: 'Ananya Iyer' }));
    if (!bookingToday) await fill(page.getByLabel('Board date'), free.date);
    await scrollTo(page.getByRole('group', { name: `Slots for ${STAFF.cardiologist.name}` }));
    await hold(page, 2500);
  });

  let appointment: { id: string; ref: string; slotStart: string; patient?: { id: string } } | undefined;
  await ch.split('3.4', { left: priya, leftLabel: 'Priya at home · patient portal', right: page, rightLabel: 'Kavya at reception · live board' }, async () => {
    await click(iyerSlots.getByRole('button').first()); // first free slot → held for 10 minutes
    await expect(page.getByRole('group', { name: `Slots for ${STAFF.cardiologist.name}` }).getByRole('button', { name: /Held/ }).first()).toBeVisible();
    await hold(priya, 1200);
    await click(priya.getByRole('button', { name: 'Continue to payment', exact: true }));
    await click(priya.getByText('Pay at hospital', { exact: true }));
    const booked = priya.waitForResponse((r) => r.url().endsWith('/api/scheduling/appointments') && r.request().method() === 'POST');
    await click(priya.getByRole('button', { name: 'Confirm booking', exact: true }));
    appointment = (await (await booked).json()).appointment;
    await expect(priya.getByText('Booking confirmed')).toBeVisible();
    await hold(page, 1500);
  });
  expect(appointment).toBeTruthy();
  saveState({ appointmentId: appointment!.id, appointmentRef: appointment!.ref, appointmentStart: appointment!.slotStart, bookingToday });

  await ch.scene('3.5', async () => {
    await click(page.getByLabel('Main navigation').getByRole('link', { name: 'Patients', exact: true }));
    await fill(page.getByPlaceholder('Search MRN, name or phone'), PRIYA.name);
    const row = page.getByRole('row').filter({ hasText: MRN }).first();
    await click(row);
    await expect(page.getByText('Patient ID').first()).toBeVisible();
    await hold(page, 1200);
    await scrollTo(page.getByText('Family', { exact: true }).first());
    await hold(page, 1800);
  });

  await ch.scene('3.6', async () => {
    await click(page.getByLabel('Main navigation').getByRole('link', { name: 'Live board', exact: true }));
    if (bookingToday) {
      await click(page.getByRole('group', { name: 'Filter by department' }).getByRole('button', { name: 'Cardiology', exact: true }));
      await click(page.locator('.mb-docboard').filter({ hasText: 'Ananya Iyer' }));
      const grid = page.getByRole('group', { name: `Slots for ${STAFF.cardiologist.name}` });
      await click(grid.getByRole('button', { name: new RegExp(`Booked, ${PRIYA.name} · ${appointment!.ref}`) }));
      await click(page.getByRole('button', { name: 'Check in', exact: true }));
      await expect(page.getByText(/Token T\d+ issued/)).toBeVisible();
    } else {
      await click(page.getByRole('button', { name: 'New walk-in', exact: true }));
      const modal = page.getByRole('dialog');
      await fill(modal.getByLabel('Patient'), PRIYA.name);
      await click(modal.getByRole('list', { name: 'Matching patients' }).getByRole('button', { name: new RegExp(MRN) }).first());
      await choose(modal.getByLabel('Doctor'), STAFF.cardiologist.name);
      await fill(modal.getByLabel('Complaint (optional)'), 'Chest tightness on climbing stairs for 3 weeks');
      await click(modal.getByRole('button', { name: 'Issue token', exact: true }));
      await expect(modal.getByText('Walk-in registered')).toBeVisible();
      await hold(page, 2000);
      await click(modal.getByRole('button', { name: 'Done', exact: true }));
    }
    await hold(page, 1200);
  });

  await ch.scene('3.7', async () => {
    await scrollTo(page.getByText('Referrals to book').first());
    await hold(page, 2500);
  });

  const me = await (await page.request.get(`/api/patients?q=${encodeURIComponent(PRIYA.name)}`)).json().catch(() => null);
  const found = me?.patients?.find?.((p: { name: string }) => p.name === PRIYA.name);
  saveState({ priyaId: appointment!.patient?.id ?? found?.id ?? readState().priyaId });
  await ch.finish();
});
