/**
 * Starts the API for the demo recording on :4500 against the demo database (medibook_hms_demo) and Redis db 1,
 * copying its output to <WORK>/api.log. The recording reads sign-in codes from that log — the same development
 * "[otp:dev] <email> → <code>" lines a person reads from the console. No helper endpoint is added to the app.
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { API_LOG, demoServerEnv, ROOT, WORK } from './paths.mjs';

mkdirSync(WORK, { recursive: true });
const log = createWriteStream(API_LOG, { flags: 'w' });
const env = demoServerEnv();

// Every value comes from the environment, so --env-file (which never overrides set variables) is not used.
const child = spawn(process.execPath, [join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs'), 'src/index.ts'], {
  cwd: join(ROOT, 'server'),
  env,
  stdio: ['ignore', 'pipe', 'pipe'],
});
for (const s of [child.stdout, child.stderr]) {
  s.on('data', (d) => {
    log.write(d);
    process.stdout.write(d);
  });
}
const stop = () => child.kill();
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
process.on('exit', stop);
child.on('exit', (code) => process.exit(code ?? 0));
