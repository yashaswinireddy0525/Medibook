/**
 * Demo database helpers: drop + create medibook_hms_demo inside the docker-compose Postgres, apply migrations, seed,
 * and flush the demo Redis db. The dev database is only ever read (row counts, to prove it was not touched).
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { assertDemoUrl, DEMO_DB, DEMO_REDIS_DB, demoDatabaseUrl, demoServerEnv, readDotEnv, ROOT } from './paths.mjs';

const PG = 'medibook-hms-postgres';
const REDIS = 'medibook-hms-redis';
const pgUser = () => readDotEnv().POSTGRES_USER ?? 'medibook';

function psql(db, sql) {
  return execFileSync('docker', ['exec', PG, 'psql', '-U', pgUser(), '-d', db, '-At', '-v', 'ON_ERROR_STOP=1', '-c', sql], { encoding: 'utf8' }).trim();
}

export function resetDemoDatabase() {
  const url = demoDatabaseUrl();
  assertDemoUrl(url);
  if (!/^[a-z_]+$/.test(DEMO_DB) || DEMO_DB === new URL(readDotEnv().DATABASE_URL).pathname.slice(1)) throw new Error('Demo DB name must differ from the dev DB');

  console.log(`[demo] Recreating database ${DEMO_DB}…`);
  psql('postgres', `DROP DATABASE IF EXISTS ${DEMO_DB} WITH (FORCE)`);
  psql('postgres', `CREATE DATABASE ${DEMO_DB}`);

  const env = { ...demoServerEnv() };
  const run = (args) => execFileSync(process.execPath, args, { cwd: join(ROOT, 'server'), env, stdio: 'inherit' });
  console.log('[demo] Applying migrations…');
  run([join(ROOT, 'node_modules', 'prisma', 'build', 'index.js'), 'migrate', 'deploy']);
  console.log('[demo] Seeding demo data (1–2 minutes)…');
  run([join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs'), 'prisma/seed.ts']);

  console.log(`[demo] Flushing Redis db ${DEMO_REDIS_DB}…`);
  execFileSync('docker', ['exec', REDIS, 'redis-cli', '-n', String(DEMO_REDIS_DB), 'FLUSHDB'], { stdio: 'inherit' });
}

/** Row counts + latest audit row of the dev database (read-only), to show the recording never touched it. */
export function devDatabaseFingerprint() {
  const db = new URL(readDotEnv().DATABASE_URL).pathname.slice(1);
  const tables = ['patients', 'visits', 'orders', 'payments', 'audit_logs', 'staff'];
  const out = { database: db };
  for (const t of tables) out[t] = Number(psql(db, `SELECT count(*) FROM "${t}"`));
  out.lastAudit = psql(db, 'SELECT coalesce(max(created_at)::text, \'\') FROM "audit_logs"');
  return out;
}
