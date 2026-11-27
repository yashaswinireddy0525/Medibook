/**
 * Shared settings for the recorded product demo (npm run demo:record).
 * Output goes to DEMO_OUTPUT_DIR (default E:\medibook-demo-output — the project drive C: is kept free of video).
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OUT = resolve(process.env.DEMO_OUTPUT_DIR ?? (existsSync('E:\\') ? 'E:\\medibook-demo-output' : join(ROOT, 'demo-output')));
export const WORK = join(OUT, '.work'); // raw recordings, logs, chapter timelines, uploads
export const API_LOG = join(WORK, 'api.log');
export const STATE_FILE = join(WORK, 'state.json');

export const API_PORT = 4500;
export const WEB_PORT = 5190;
export const DEMO_DB = 'medibook_hms_demo';
export const DEMO_REDIS_DB = 1; // dev uses Redis db 0; the demo flushes only db 1

/** Parses the root .env (KEY=VALUE lines) without touching process.env. */
export function readDotEnv() {
  const out = {};
  for (const line of readFileSync(join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!m) continue;
    let v = m[2];
    if (/^".*"$/.test(v) || /^'.*'$/.test(v)) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

/** The dev DATABASE_URL with the database name swapped for the demo database. Refuses anything else. */
export function demoDatabaseUrl() {
  const dev = readDotEnv().DATABASE_URL;
  if (!dev) throw new Error('DATABASE_URL missing from .env');
  const u = new URL(dev);
  u.pathname = `/${DEMO_DB}`;
  const url = u.toString();
  assertDemoUrl(url);
  return url;
}

export function assertDemoUrl(url) {
  if (new URL(url).pathname !== `/${DEMO_DB}`) throw new Error(`Refusing to use ${url}: the demo only runs against ${DEMO_DB}`);
}

export function demoRedisUrl() {
  const u = new URL(readDotEnv().REDIS_URL ?? 'redis://localhost:6380');
  u.pathname = `/${DEMO_REDIS_DB}`;
  return u.toString();
}

/** Environment for every demo server process: demo DB, demo Redis db, console mail, OTPs in the log. */
export function demoServerEnv() {
  return {
    ...readDotEnv(),
    ...process.env,
    NODE_ENV: 'development', // development OTP log lines ([otp:dev]) are printed only in development
    DEMO_MODE: 'true',
    DATABASE_URL: demoDatabaseUrl(),
    REDIS_URL: demoRedisUrl(),
    PORT: String(API_PORT),
    APP_URL: `http://localhost:${WEB_PORT}`,
    CORS_ORIGIN: `http://localhost:${WEB_PORT}`,
    UPLOAD_DIR: join(WORK, 'uploads'),
    MAIL_TRANSPORT: 'console', // never send real email from a recording
    // Sign-ins for ~12 staff and 1 patient per run must not trip the per-hour / per-IP limits.
    OTP_MAX_PER_HOUR: '1000',
    OTP_RESEND_COOLDOWN_SECONDS: '1',
    RATE_LIMIT_LOGIN_PER_IP: '100000',
    RATE_LIMIT_LOGIN_PER_ACCOUNT: '100000',
    RATE_LIMIT_OTP_PER_IP: '100000',
  };
}
