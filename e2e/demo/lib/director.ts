/**
 * The demo "director": records one chapter as a timeline of scenes on a 1440×900 video.
 *  - caption bar before each scene (scene number + narration from docs/demo-script.md), fading in/out
 *  - 3-second chapter title card
 *  - 2px teal outline around every element for 600 ms before it is clicked
 *  - two-window scenes: a second recorded window; assemble.mjs lays both side by side for that scene
 *  - "(if built)" scenes: probed first, skipped and logged when the screen does not exist
 * Everything on screen that is not the app is injected with page.evaluate — nothing is added to the app.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, BrowserContext, Locator, Page } from '@playwright/test';
import { API_LOG, HIGHLIGHT_MS, PASSWORD, RAW_DIR, ROOT, SCENE_PAUSE_MS, SPLIT, STAFF, STATE_FILE, TIMELINE_DIR, TITLE_CARD_MS, VIEWPORT, WEB_PORT, WORK, type Who } from './config';
import { readScript, type ScriptChapter, type ScriptScene } from './script';

const BASE_URL = `http://localhost:${WEB_PORT}`;
const CONTEXT = { viewport: VIEWPORT, deviceScaleFactor: 1, locale: 'en-IN', timezoneId: 'Asia/Kolkata', baseURL: BASE_URL };

/* ------------------------------------------------------------------ shared state between chapters */

export interface DemoState { priyaId?: string; priyaMrn?: string; appointmentRef?: string; appointmentStart?: string; [k: string]: unknown }
export const readState = (): DemoState => (existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : {});
export const saveState = (patch: DemoState) => writeFileSync(STATE_FILE, JSON.stringify({ ...readState(), ...patch }, null, 2));

/* ------------------------------------------------------------------ OTP from the demo API's dev log */

const logSize = () => { try { return statSync(API_LOG).size; } catch { return 0; } };

/** Waits for the next development code printed for `email` after byte offset `from` of the demo API log. */
async function otpFor(email: string, from: number): Promise<string> {
  const re = new RegExp(`\\[otp:dev\\] ${email.replace(/[.+]/g, '\\$&')} → (\\d{6})`, 'g');
  for (let i = 0; i < 150; i++) {
    const all = [...readFileSync(API_LOG).subarray(from).toString('utf8').matchAll(re)];
    if (all.length) return all[all.length - 1]![1]!;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`No sign-in code for ${email} in ${API_LOG}`);
}

/* ------------------------------------------------------------------ overlay (injected with page.evaluate) */

const OVERLAY_CSS = `
#demo-caption{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);width:80%;box-sizing:border-box;z-index:2147483647;
  display:flex;gap:16px;align-items:center;padding:16px 24px;border-radius:14px;background:#0F172A;color:#fff;
  font:500 18px/1.45 Inter,"Segoe UI",system-ui,sans-serif;box-shadow:0 12px 32px rgba(15,23,42,.35);pointer-events:none;
  opacity:0;transition:opacity .4s ease}
#demo-caption.on{opacity:1}
#demo-caption b{flex:none;padding:3px 10px;border-radius:999px;background:#0F766E;font-weight:700;font-size:15px;letter-spacing:.02em}
#demo-card{position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;background:#0F766E;color:#fff;text-align:center;
  font-family:Inter,"Segoe UI",system-ui,sans-serif;opacity:0;transition:opacity .4s ease}
#demo-card.on{opacity:1}
#demo-card .tile{display:inline-grid;place-items:center;width:72px;height:72px;border-radius:18px;background:#fff;color:#0F766E;font:800 48px/1 Inter,Arial}
#demo-card .kicker{margin-top:28px;font-size:18px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:#99F6E4}
#demo-card h1{margin:10px 0 14px;font-size:54px;font-weight:800;color:#fff;letter-spacing:-.01em}
#demo-card p{margin:0;font-size:22px;color:#CCFBF1}
.demo-hl{position:fixed;z-index:2147483645;border:2px solid #0F766E;border-radius:8px;pointer-events:none;box-shadow:0 0 0 4px rgba(15,118,110,.18)}`;

async function ensureStyle(page: Page) {
  await page.evaluate((css) => {
    if (document.getElementById('demo-style')) return;
    const s = document.createElement('style');
    s.id = 'demo-style';
    s.textContent = css;
    document.head.append(s);
  }, OVERLAY_CSS);
}

async function showCaption(page: Page, num: string, text: string, fade = true) {
  await ensureStyle(page);
  await page.evaluate(({ num, text, fade }) => {
    let el = document.getElementById('demo-caption');
    if (!el) {
      el = document.createElement('div');
      el.id = 'demo-caption';
      document.body.append(el);
    }
    el.innerHTML = '';
    const b = document.createElement('b');
    b.textContent = num;
    const span = document.createElement('span');
    span.textContent = text;
    el.append(b, span);
    if (!fade) el.style.transition = 'none';
    void el.offsetWidth;
    el.classList.add('on');
    if (!fade) requestAnimationFrame(() => { el!.style.transition = ''; });
  }, { num, text, fade });
}

async function hideCaption(page: Page) {
  await page.evaluate(() => document.getElementById('demo-caption')?.classList.remove('on')).catch(() => undefined);
}

/* ------------------------------------------------------------------ timeline types (read by assemble.mjs) */

interface Clip { video: string; t0: number }
interface SplitRecord { id: string; start: number; end: number; left: Clip; right: Clip; overlay: string }
export interface Timeline {
  id: string; slug: string; name: string; role: string;
  main: Clip; start: number; end: number;
  scenes: { id: string; title: string; start: number; end: number }[];
  cuts: { start: number; end: number }[];
  splits: SplitRecord[];
  skipped: { id: string; title: string; reason: string }[];
}

/* ------------------------------------------------------------------ the chapter */

interface Recorded { ctx: BrowserContext; page: Page; t0: number; name: string }

export class Chapter {
  readonly script: ScriptChapter;
  private main?: Recorded;
  private extra: Recorded[] = [];
  private hiddenCtx: BrowserContext[] = [];
  private caption: { num: string; text: string } | null = null;
  private tl: Timeline;
  private done = new Set<string>();

  constructor(private browser: Browser, readonly slug: string) {
    const id = slug.slice(0, 2);
    const ch = readScript(ROOT).find((c) => c.id === id);
    if (!ch) throw new Error(`Chapter ${id} is not in docs/demo-script.md`);
    this.script = ch;
    this.tl = { id, slug, name: ch.name, role: ch.role, main: { video: '', t0: 0 }, start: 0, end: 0, scenes: [], cuts: [], splits: [], skipped: [] };
    mkdirSync(RAW_DIR, { recursive: true });
    mkdirSync(TIMELINE_DIR, { recursive: true });
  }

  private now() { return (Date.now() - (this.main?.t0 ?? Date.now())) / 1000; }

  private async recorded(name: string): Promise<Recorded> {
    const ctx = await this.browser.newContext({ ...CONTEXT, recordVideo: { dir: join(WORK, 'tmp-video'), size: VIEWPORT } });
    const page = await ctx.newPage();
    const t0 = Date.now();
    const rec = { ctx, page, t0, name };
    // Full page loads wipe the overlay: put the current caption straight back (no fade) after each load.
    page.on('domcontentloaded', () => {
      if (rec === this.main && this.caption) void showCaption(page, this.caption.num, this.caption.text, false).catch(() => undefined);
    });
    return rec;
  }

  /** The chapter's main recorded window. */
  async open(path = '/login'): Promise<Page> {
    this.main = await this.recorded('main');
    await this.main.page.goto(path);
    await this.main.page.waitForLoadState('networkidle').catch(() => undefined);
    return this.main.page;
  }

  /** A second recorded window, used only by two-window scenes. Open it before open() so its sign-in is off camera. */
  async window(name: string): Promise<Page> {
    const rec = await this.recorded(name);
    this.extra.push(rec);
    return rec.page;
  }

  /** A browser window that is never recorded (preparation steps). */
  async hidden(): Promise<Page> {
    const ctx = await this.browser.newContext(CONTEXT);
    this.hiddenCtx.push(ctx);
    return ctx.newPage();
  }

  get page(): Page {
    if (!this.main) throw new Error('open() first');
    return this.main.page;
  }

  /** 3-second full-screen chapter card (teal, chapter name and role). The video starts here. */
  async titleCard() {
    const page = this.page;
    await ensureStyle(page);
    await page.evaluate(({ n, name, role }) => {
      const el = document.createElement('div');
      el.id = 'demo-card';
      el.innerHTML = `<div><div class="tile">+</div><div class="kicker">MediBook HMS · Chapter ${n}</div><h1></h1><p></p></div>`;
      el.querySelector('h1')!.textContent = name;
      el.querySelector('p')!.textContent = role;
      el.classList.add('on');
      el.style.transition = 'none';
      document.body.append(el);
      requestAnimationFrame(() => { el.style.transition = ''; });
    }, { n: this.tl.id, name: this.script.name, role: this.script.role });
    await page.waitForTimeout(150);
    this.tl.start = this.now();
    await page.waitForTimeout(TITLE_CARD_MS);
    await page.evaluate(() => document.getElementById('demo-card')?.classList.remove('on'));
    await page.waitForTimeout(450);
    await page.evaluate(() => document.getElementById('demo-card')?.remove());
  }

  /** Full-screen card at the end of the last chapter. */
  async closingCard(title: string, line: string, ms = 4000) {
    const page = this.page;
    await ensureStyle(page);
    await page.evaluate(({ title, line }) => {
      const el = document.createElement('div');
      el.id = 'demo-card';
      el.innerHTML = `<div><div class="tile">+</div><h1></h1><p></p></div>`;
      el.querySelector('h1')!.textContent = title;
      el.querySelector('p')!.textContent = line;
      document.body.append(el);
      void el.offsetWidth;
      el.classList.add('on');
    }, { title, line });
    await page.waitForTimeout(ms);
  }

  private sceneDef(id: string): ScriptScene {
    const s = this.script.scenes.find((x) => x.id === id);
    if (!s) throw new Error(`Scene ${id} is not in chapter ${this.tl.id} of docs/demo-script.md`);
    if (this.done.has(id)) throw new Error(`Scene ${id} recorded twice`);
    this.done.add(id);
    return s;
  }

  /** Caption → actions → 1.5 s hold → caption fades out. */
  async scene(id: string, body: () => Promise<void>) {
    const s = this.sceneDef(id);
    const page = this.page;
    const start = this.now();
    this.caption = { num: id, text: s.narration };
    await showCaption(page, id, s.narration);
    await page.waitForTimeout(readTime(s.narration));
    await body();
    await page.waitForTimeout(SCENE_PAUSE_MS);
    this.caption = null;
    await hideCaption(page);
    await page.waitForTimeout(450);
    this.tl.scenes.push({ id, title: s.title, start, end: this.now() });
    console.log(`  ✓ ${id} ${s.title}`);
  }

  /** A scene recorded only if `probe` finds the screen; otherwise skipped and logged (never fails the run). */
  async sceneIfBuilt(id: string, probe: () => Promise<string | null>, body: () => Promise<void>) {
    const s = this.script.scenes.find((x) => x.id === id);
    const missing = await probe();
    if (missing) {
      this.sceneDef(id);
      this.tl.skipped.push({ id, title: s?.title ?? id, reason: missing });
      console.log(`  ⤼ ${id} ${s?.title ?? ''} — skipped: ${missing}`);
      return;
    }
    await this.scene(id, body);
  }

  /**
   * Two-window scene. Both windows are recorded; in the final video this scene shows `left` and `right` side by side
   * with labels and the caption under them. One of the two must be the main window.
   */
  async split(id: string, panes: { left: Page; leftLabel: string; right: Page; rightLabel: string }, body: () => Promise<void>) {
    const s = this.sceneDef(id);
    const clip = (p: Page): Clip => {
      const r = [this.main!, ...this.extra].find((x) => x.page === p);
      if (!r) throw new Error('split() needs recorded windows');
      return { video: r.name, t0: r.t0 };
    };
    const overlay = join(RAW_DIR, `${this.slug}-${id}-overlay.png`);
    await this.renderSplitOverlay(overlay, id, s.narration, panes.leftLabel, panes.rightLabel);
    const start = this.now();
    await this.page.waitForTimeout(readTime(s.narration));
    await body();
    await this.page.waitForTimeout(SCENE_PAUSE_MS + 500);
    const end = this.now();
    this.tl.splits.push({ id, start, end, left: clip(panes.left), right: clip(panes.right), overlay });
    this.tl.scenes.push({ id, title: s.title, start, end });
    console.log(`  ✓ ${id} ${s.title} (two windows)`);
  }

  /** Steps that must happen but are not part of the story (cut out of the video). */
  async offCamera(body: () => Promise<void>) {
    const start = this.now();
    await body();
    this.tl.cuts.push({ start, end: this.now() });
  }

  private async renderSplitOverlay(file: string, num: string, text: string, leftLabel: string, rightLabel: string) {
    const ctx = await this.browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    const label = (x: number, t: string) => `<div class="lbl" style="left:${x}px;width:${SPLIT.paneW}px"><i></i>${esc(t)}</div>`;
    await p.setContent(`<html><head><link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700&display=swap" rel="stylesheet">
      <style>html,body{margin:0;background:transparent}${OVERLAY_CSS}
      .lbl{position:fixed;top:${SPLIT.y - 52}px;display:flex;align-items:center;gap:10px;color:#fff;font:600 19px Inter,"Segoe UI",sans-serif}
      .lbl i{width:10px;height:10px;border-radius:50%;background:#2DD4BF}
      .frame{position:fixed;top:${SPLIT.y - 1}px;width:${SPLIT.paneW}px;height:${SPLIT.paneH}px;border:1px solid rgba(255,255,255,.18);border-radius:4px}
      </style></head><body>
      ${label(SPLIT.leftX, leftLabel)}${label(SPLIT.rightX, rightLabel)}
      <div class="frame" style="left:${SPLIT.leftX - 1}px"></div><div class="frame" style="left:${SPLIT.rightX - 1}px"></div>
      <div id="demo-caption" class="on" style="transition:none"><b>${esc(num)}</b><span>${esc(text)}</span></div></body></html>`);
    await p.waitForLoadState('networkidle').catch(() => undefined);
    await p.screenshot({ path: file, omitBackground: true });
    await ctx.close();
  }

  /** Closes the windows, keeps the videos and writes the chapter timeline for assemble.mjs. */
  async finish() {
    const missing = this.script.scenes.filter((s) => !this.done.has(s.id)).map((s) => s.id);
    if (missing.length) throw new Error(`Chapter ${this.tl.id}: scenes not recorded or skipped: ${missing.join(', ')}`);
    this.tl.end = this.now();
    const all = [this.main!, ...this.extra];
    for (const r of all) await r.ctx.close();
    for (const c of this.hiddenCtx) await c.close();
    const videos: Record<string, string> = {};
    for (const r of all) {
      const dest = join(RAW_DIR, `${this.slug}-${r.name}.webm`);
      await r.page.video()!.saveAs(dest);
      videos[r.name] = dest;
    }
    this.tl.main = { video: videos.main!, t0: this.main!.t0 };
    for (const sp of this.tl.splits) {
      sp.left.video = videos[sp.left.video]!;
      sp.right.video = videos[sp.right.video]!;
    }
    writeFileSync(join(TIMELINE_DIR, `${this.slug}.json`), JSON.stringify(this.tl, null, 2));
    const secs = this.tl.end - this.tl.start - this.tl.cuts.reduce((n, c) => n + c.end - c.start, 0);
    const skipped = this.tl.skipped.length ? ` · skipped ${this.tl.skipped.map((s) => s.id).join(', ')}` : '';
    console.log(`✅ Chapter ${this.tl.id} — ${this.tl.name} recorded (${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}${skipped})`);
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Time to read the caption before the first action (the caption stays up for the whole scene). */
const readTime = (text: string) => Math.min(5500, Math.max(3000, text.split(/\s+/).length * 230));

/* ------------------------------------------------------------------ actions with click highlight */

/** Draws a 2px teal outline around the element for 600 ms. */
export async function highlight(target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) return;
  const page = target.page();
  await ensureStyle(page);
  await page.evaluate((b) => {
    const el = document.createElement('div');
    el.className = 'demo-hl';
    Object.assign(el.style, { left: `${b.x - 4}px`, top: `${b.y - 4}px`, width: `${b.width + 8}px`, height: `${b.height + 8}px` });
    document.body.append(el);
    setTimeout(() => el.remove(), 600);
  }, box);
  await page.waitForTimeout(HIGHLIGHT_MS);
}

export async function click(target: Locator) {
  await target.waitFor({ state: 'visible' });
  await highlight(target);
  await target.click();
}

export async function fill(target: Locator, text: string) {
  await target.waitFor({ state: 'visible' });
  await target.scrollIntoViewIfNeeded();
  await target.click();
  // Text appears in six growing steps so viewers see it being entered (each step sets the whole value, so no
  // keystroke can be lost in a re-rendering React form). Dates are set at once.
  const type = await target.getAttribute('type').catch(() => null);
  if (type !== 'date' && type !== 'file' && text.length > 3) {
    const step = Math.ceil(text.length / 6);
    for (let i = step; i < text.length; i += step) await target.fill(text.slice(0, i));
  }
  await target.fill(text);
}

/** Picks the <option> containing `text` in a native select (highlighting the select first). */
export async function choose(select: Locator, text: string | RegExp) {
  await select.waitFor({ state: 'visible' });
  await highlight(select);
  const option = select.locator('option').filter({ hasText: text }).first();
  await option.waitFor({ state: 'attached' });
  await select.selectOption((await option.getAttribute('value'))!);
}

/** Holds the screen so viewers can read it (scaled to pace the whole demo at ~15–18 minutes). */
export const HOLD_SCALE = 1.9;
export const hold = (page: Page, ms: number) => page.waitForTimeout(Math.round(ms * HOLD_SCALE));

/** Smoothly scrolls an element to the middle of the screen. */
export async function scrollTo(target: Locator, block: 'center' | 'start' = 'center') {
  await target.evaluate((el, block) => el.scrollIntoView({ behavior: 'smooth', block }), block);
  await target.page().waitForTimeout(700);
}

export async function scrollTop(page: Page) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await page.waitForTimeout(600);
}

/* ------------------------------------------------------------------ sign-in */

/** Staff sign-in through the UI: staff ID + password (masked) → emailed code (read from the demo log) → home. */
export async function signInStaff(page: Page, who: Who, opts: { wrongCodeFirst?: boolean; onWrongCode?: () => Promise<void> } = {}) {
  const s = STAFF[who];
  if (!page.url().includes('/login')) await page.goto('/login');
  const staffTab = page.getByRole('radio', { name: 'Staff' }).or(page.getByRole('tab', { name: 'Staff', exact: true })).or(page.getByRole('button', { name: 'Staff', exact: true }));
  if (await staffTab.first().isVisible().catch(() => false)) await staffTab.first().click();
  await fill(page.getByLabel('Staff ID'), s.staffId);
  await fill(page.getByLabel('Password'), PASSWORD);
  const mark = logSize();
  await click(page.getByRole('button', { name: 'Continue', exact: true }));
  const code = await otpFor(s.email, mark);
  const otp = page.locator('input.mb-otp');
  if (opts.wrongCodeFirst) {
    const wrong = code === '000000' ? '111111' : '000000';
    await fill(otp, wrong);
    await click(page.getByRole('button', { name: /Verify/ }));
    await page.getByText(/incorrect|attempts? left/i).first().waitFor();
    await opts.onWrongCode?.();
    await otp.fill('');
  }
  await fill(otp, code);
  await click(page.getByRole('button', { name: /Verify/ }));
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await page.waitForLoadState('networkidle').catch(() => undefined);
}

/** Patient sign-in: email → emailed code → portal. */
export async function signInPatient(page: Page, email: string) {
  await page.goto('/login?tab=patient');
  await fill(page.getByLabel('Email'), email);
  const mark = logSize();
  await click(page.getByRole('button', { name: 'Send OTP', exact: true }));
  const code = await otpFor(email, mark);
  await fill(page.locator('input.mb-otp'), code);
  await click(page.getByRole('button', { name: /Verify/ }));
  await page.waitForURL(/\/patient/);
  await page.waitForLoadState('networkidle').catch(() => undefined);
}

export { otpFor, logSize };

/**
 * Does a screen exist? Looks for a menu link matching `link` on the signed-in page, then tries each candidate route in
 * a throwaway tab of the same session (a route counts only if it renders without "Page not found" and is not
 * redirected away). Returns null when found, or the reason it is missing.
 */
export function screenProbe(page: Page, what: string, link: RegExp, routes: string[]): () => Promise<string | null> {
  return async () => {
    const links = page.locator('nav a, header a, aside a, .mb-side a').filter({ hasText: link });
    if (await links.count()) return null;
    const tab = await page.context().newPage();
    try {
      for (const r of routes) {
        await tab.goto(r);
        await tab.waitForLoadState('networkidle').catch(() => undefined);
        const notFound = await tab.getByText('Page not found').isVisible().catch(() => false);
        if (!notFound && new URL(tab.url()).pathname === r) return null;
      }
    } finally {
      await tab.close();
    }
    return `Not built yet: no ${what} screen (no menu link matching ${link}, and ${routes.join(', ')} ${routes.length > 1 ? 'are' : 'is'} not a page).`;
  };
}

export async function signOut(page: Page) {
  const staff = page.getByRole('button', { name: 'Log out', exact: true });
  await click(staff.first());
  await page.waitForURL(/\/login/);
}
