/** Demo settings shared by the Playwright config and the chapter specs (values come from record.mjs via env). */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const ROOT = resolve(__dirname, '..', '..', '..');
/** Same rule as paths.mjs: DEMO_OUTPUT_DIR, else E:\medibook-demo-output, else ./demo-output. */
export const OUT = resolve(process.env.DEMO_OUTPUT_DIR ?? (existsSync('E:\\') ? 'E:\\medibook-demo-output' : join(ROOT, 'demo-output')));
export const WORK = join(OUT, '.work');
export const API_LOG = join(WORK, 'api.log');
export const STATE_FILE = join(WORK, 'state.json');
export const RAW_DIR = join(WORK, 'raw');
export const TIMELINE_DIR = join(WORK, 'timelines');
export const API_PORT = 4500;
export const WEB_PORT = 5190;

export const VIEWPORT = { width: 1440, height: 900 };
export const SLOW_MO = 250;
export const SCENE_PAUSE_MS = 1500; // hold after every scene so viewers can read the screen
export const TITLE_CARD_MS = 3000;
export const HIGHLIGHT_MS = 600;

/** Two-window layout (assemble.mjs uses the same numbers): two 708×442 panes on a dark 1440×900 frame. */
export const SPLIT = { paneW: 708, paneH: 442, leftX: 8, rightX: 724, y: 178, bg: '#1E293B' };

/** Seeded staff (README · server/prisma/seed.ts). The password comes from .env and is never shown or captioned. */
export const PASSWORD = process.env.SEED_STAFF_PASSWORD ?? 'MediBook@2026';
export const STAFF = {
  admin: { staffId: 'HMS-ADM-0001', email: 'admin@medibook.local', name: 'Anita Rao' },
  reception: { staffId: 'HMS-REC-0001', email: 'reception@medibook.local', name: 'Kavya Menon' },
  cardiologist: { staffId: 'HMS-DOC-0001', email: 'doctor@medibook.local', name: 'Dr. Ananya Iyer' },
  lab: { staffId: 'HMS-LAB-0001', email: 'lab@medibook.local', name: 'Ravi Kumar' },
  radiology: { staffId: 'HMS-RAD-0001', email: 'radiology@medibook.local', name: 'Meera Pillai' },
  nutritionist: { staffId: 'HMS-DOC-0004', email: 'doctor.nutrition@medibook.local', name: 'Dr. Sneha Kulkarni' },
  pharmacist: { staffId: 'HMS-PHA-0001', email: 'pharmacy@medibook.local', name: 'Suresh Babu' },
  accounts: { staffId: 'HMS-ACC-0001', email: 'accounts@medibook.local', name: 'Farah Khan' },
  orthopaedician: { staffId: 'HMS-DOC-0005', email: 'doctor.ortho@medibook.local', name: 'Dr. Karthik Rao' },
} as const;
export type Who = keyof typeof STAFF;

export const PRIYA = {
  name: 'Priya Sharma',
  gender: 'Female',
  dateOfBirth: '1988-03-22',
  phone: '+91 98860 41237',
  email: 'priya.sharma@medibook.local',
};
