/** Chapter 05 — Lab and radiology (Ravi Kumar · Meera Pillai). Scenes 5.1–5.5 of docs/demo-script.md. */
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { PRIYA, RAW_DIR } from './lib/config';
import { Chapter, click, fill, hold, scrollTo, signInStaff, signOut, readState } from './lib/director';

export const ECG_FINDINGS = 'Sinus rhythm 78/min. Normal axis. No ST–T changes.';
export const XRAY_FINDINGS = 'Clear lung fields. Normal cardiac silhouette (CTR 0.45). No effusion.';

test('05 · Lab and radiology', async ({ browser }) => {
  const MRN = readState().priyaMrn as string; // Priya's own Patient ID — the seed may contain another "Priya Sharma"
  expect(MRN, 'Priya’s MRN from chapter 02').toBeTruthy();
  const ch = new Chapter(browser, '05-diagnostics');

  // Off camera: render a one-page X-ray report image to attach in 5.5.
  const report = join(RAW_DIR, 'chest-xray-report.png');
  const pen = await ch.hidden();
  await pen.setViewportSize({ width: 820, height: 1060 });
  await pen.setContent(`<body style="margin:0;font:16px/1.5 Inter,Segoe UI,sans-serif;color:#0F172A;background:#fff">
    <div style="background:#0F766E;color:#fff;padding:22px 32px;font-size:22px;font-weight:700">MediBook Hospital · Radiology report</div>
    <div style="padding:28px 32px"><p><b>Patient:</b> ${PRIYA.name} &nbsp; <b>Study:</b> Chest X-ray (PA view)</p>
    <div style="height:520px;margin:18px 0;border-radius:12px;background:radial-gradient(ellipse at 38% 50%,#cbd5e1 0 18%,transparent 19%),radial-gradient(ellipse at 62% 50%,#cbd5e1 0 18%,transparent 19%),#111827"></div>
    <p><b>Findings:</b> ${XRAY_FINDINGS}</p><p><b>Impression:</b> Normal chest radiograph.</p><p style="color:#64748B">Reported by Meera Pillai, Radiology</p></div></body>`);
  await pen.screenshot({ path: report });

  const page = await ch.open('/login');
  await ch.titleCard();
  const row = () => page.getByRole('row').filter({ hasText: MRN }).first();

  await ch.scene('5.1', async () => {
    await signInStaff(page, 'lab');
    await expect(page).toHaveURL(/\/lab$/);
    await expect(row()).toContainText('ECG (12-lead)');
    await scrollTo(row());
    await hold(page, 2000);
  });

  await ch.scene('5.2', async () => {
    await click(row().getByRole('button', { name: 'Sample collected', exact: true }));
    await expect(row().getByRole('button', { name: 'Upload result', exact: true })).toBeVisible();
    await hold(page, 1200);
  });

  await ch.scene('5.3', async () => {
    await click(row().getByRole('button', { name: 'Upload result', exact: true }));
    await fill(page.getByLabel('Findings'), ECG_FINDINGS);
    await click(page.getByRole('tab', { name: 'Normal', exact: true }));
    await click(page.getByRole('button', { name: 'Upload result', exact: true }).last());
    await expect(page.getByText(ECG_FINDINGS).or(page.getByText(/Result ready/i)).first()).toBeVisible();
    await hold(page, 2000);
  });

  await ch.scene('5.4', async () => {
    await signOut(page);
    await signInStaff(page, 'radiology');
    await expect(page).toHaveURL(/\/radiology$/);
    await expect(row()).toContainText('Chest X-ray');
    await scrollTo(row());
    await hold(page, 1500);
  });

  await ch.scene('5.5', async () => {
    await click(row().getByRole('button', { name: 'Scan done', exact: true }));
    await click(row().getByRole('button', { name: 'Upload result', exact: true }));
    await fill(page.getByLabel('Findings'), XRAY_FINDINGS);
    await page.getByLabel('Report file (optional)').setInputFiles(report);
    await hold(page, 600);
    await click(page.getByRole('button', { name: 'Upload result', exact: true }).last());
    await scrollTo(page.getByText('Results today').first());
    await hold(page, 2500);
  });

  await ch.finish();
});
