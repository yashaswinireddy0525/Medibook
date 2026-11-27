/**
 * Turns the raw chapter recordings into the final videos with ffmpeg (ffmpeg-static):
 *   <OUT>/chapters/NN-name.mp4  — from the title card to the end, off-camera steps cut out, two-window scenes
 *                                  composed side by side with labels and the caption under them
 *   <OUT>/medibook-demo-full.mp4 — all chapters joined with 1-second fades
 * All H.264 (libx264 -preset veryfast), 1440×900, 25 fps, yuv420p.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ffmpegPath from 'ffmpeg-static';
import { OUT, WORK } from './paths.mjs';

const W = 1440, H = 900, FPS = 25;
const SPLIT = { paneW: 708, paneH: 442, leftX: 8, rightX: 724, y: 178, bg: '0x1E293B' }; // = lib/config.ts SPLIT
const ENCODE = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart'];
const f3 = (n) => Math.max(0, n).toFixed(3);

function ffmpeg(args) {
  const r = spawnSync(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.status !== 0) throw new Error(`ffmpeg failed (${r.status})`);
}

/** Duration in seconds, read from ffmpeg's header output (ffmpeg-static ships no ffprobe). */
export function duration(file) {
  const r = spawnSync(ffmpegPath, ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr);
  if (!m) throw new Error(`No duration for ${file}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

export const readTimelines = () =>
  readdirSync(join(WORK, 'timelines')).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(join(WORK, 'timelines', f), 'utf8')));

/** Main-timeline segments: plain stretches of the main window and two-window scenes, minus off-camera cuts. */
function segments(tl) {
  const events = [
    ...tl.cuts.map((c) => ({ ...c, kind: 'cut' })),
    ...tl.splits.map((s) => ({ start: s.start, end: s.end, kind: 'split', split: s })),
  ].sort((a, b) => a.start - b.start);
  const out = [];
  let t = tl.start;
  for (const e of events) {
    if (e.start > t + 0.04) out.push({ kind: 'main', start: t, end: e.start });
    if (e.kind === 'split') out.push(e);
    t = Math.max(t, e.end);
  }
  if (tl.end > t + 0.04) out.push({ kind: 'main', start: t, end: tl.end });
  return out;
}

export function buildChapter(tl) {
  const dir = join(OUT, 'chapters');
  mkdirSync(dir, { recursive: true });
  const out = join(dir, `${tl.slug}.mp4`);
  const segs = segments(tl);
  const inputs = ['-i', tl.main.video];
  const filters = [];
  const usesMain = segs.length; // every segment takes one copy of the main stream
  filters.push(`[0:v]fps=${FPS},scale=${W}:${H},setsar=1,split=${usesMain}${segs.map((_, i) => `[m${i}]`).join('')}`);
  const labels = [];
  segs.forEach((s, i) => {
    if (s.kind === 'main') {
      filters.push(`[m${i}]trim=start=${f3(s.start)}:end=${f3(s.end)},setpts=PTS-STARTPTS[s${i}]`);
    } else {
      const sp = s.split;
      const mainIsLeft = sp.left.video === tl.main.video;
      const other = mainIsLeft ? sp.right : sp.left;
      const offset = (other.t0 - tl.main.t0) / 1000; // other-window time = main time − offset
      const dur = s.end - s.start;
      const vIdx = inputs.length / 2;
      inputs.push('-i', other.video);
      const oIdx = inputs.length / 2;
      inputs.push('-loop', '1', '-framerate', String(FPS), '-t', f3(dur), '-i', sp.overlay);
      filters.push(`[m${i}]trim=start=${f3(s.start)}:end=${f3(s.end)},setpts=PTS-STARTPTS,scale=${SPLIT.paneW}:${SPLIT.paneH}[pm${i}]`);
      filters.push(`[${vIdx}:v]fps=${FPS},trim=start=${f3(s.start - offset)}:end=${f3(s.end - offset)},setpts=PTS-STARTPTS,scale=${SPLIT.paneW}:${SPLIT.paneH},setsar=1[po${i}]`);
      filters.push(`color=c=${SPLIT.bg}:s=${W}x${H}:r=${FPS}:d=${f3(dur)}[bg${i}]`);
      const [l, r] = mainIsLeft ? [`pm${i}`, `po${i}`] : [`po${i}`, `pm${i}`];
      filters.push(`[bg${i}][${l}]overlay=${SPLIT.leftX}:${SPLIT.y}:eof_action=repeat[a${i}]`);
      filters.push(`[a${i}][${r}]overlay=${SPLIT.rightX}:${SPLIT.y}:eof_action=repeat[b${i}]`);
      filters.push(`[${oIdx}:v]format=rgba,fade=in:st=0:d=0.4:alpha=1,fade=out:st=${f3(dur - 0.45)}:d=0.4:alpha=1[ov${i}]`);
      filters.push(`[b${i}][ov${i}]overlay=0:0:shortest=1,setsar=1[s${i}]`);
    }
    labels.push(`[s${i}]`);
  });
  filters.push(`${labels.join('')}concat=n=${labels.length}:v=1:a=0,format=yuv420p[out]`);
  ffmpeg([...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-an', ...ENCODE, out]);
  return out;
}

/** Joins the chapter files with 1-second cross-fades. */
export function buildFull(files) {
  const out = join(OUT, 'medibook-demo-full.mp4');
  const durs = files.map(duration);
  const inputs = files.flatMap((f) => ['-i', f]);
  const filters = [];
  let prev = '[0:v]';
  let acc = durs[0];
  for (let i = 1; i < files.length; i++) {
    const label = i === files.length - 1 ? '[out]' : `[x${i}]`;
    filters.push(`${prev}[${i}:v]xfade=transition=fade:duration=1:offset=${f3(acc - 1)}${label}`);
    prev = label;
    acc += durs[i] - 1;
  }
  if (files.length === 1) filters.push('[0:v]null[out]');
  ffmpeg([...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-an', ...ENCODE, out]);
  return out;
}

// `node e2e/demo/assemble.mjs` rebuilds the videos from the last recording.
if (process.argv[1] && process.argv[1].endsWith('assemble.mjs')) {
  const files = readTimelines().map((tl) => { console.log(`[demo] Encoding ${tl.slug}…`); return buildChapter(tl); });
  console.log('[demo] Joining chapters…');
  buildFull(files);
  execFileSync(process.execPath, ['-e', ''], { stdio: 'ignore' });
}
