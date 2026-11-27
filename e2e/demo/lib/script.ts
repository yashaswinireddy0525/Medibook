/** Reads docs/demo-script.md: chapters (name, role) and scenes (number, title, narration). Single source of captions. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface ScriptScene { id: string; title: string; narration: string; ifBuilt: boolean; twoWindow: boolean }
export interface ScriptChapter { id: string; name: string; role: string; scenes: ScriptScene[] }

const plain = (s: string) => s.replace(/\*\*|`/g, '').replace(/\*([^*]+)\*/g, '$1').trim();

export function readScript(root: string): ScriptChapter[] {
  const md = readFileSync(join(root, 'docs', 'demo-script.md'), 'utf8');
  const chapters: ScriptChapter[] = [];
  let current: ScriptChapter | null = null;
  for (const line of md.split(/\r?\n/)) {
    const ch = /^## Chapter (\d\d) — (.+)$/.exec(line);
    if (ch) {
      current = { id: ch[1]!, name: plain(ch[2]!), role: '', scenes: [] };
      chapters.push(current);
      continue;
    }
    if (!current) continue;
    const role = /^\*\*Roles?:\*\*\s*(.+)$/.exec(line);
    if (role) {
      current.role = plain(role[1]!).replace(/\s*\((HMS-[A-Z]+-\d+)\)/g, '');
      continue;
    }
    const row = /^\|\s*(\d+\.\d+)\s*\|\s*([^|]+)\|\s*([^|]+)\|/.exec(line);
    if (row) {
      const title = plain(row[2]!);
      current.scenes.push({
        id: row[1]!,
        title: title.replace(/\s*\((if built|two windows)\)/gi, ''),
        narration: plain(row[3]!),
        ifBuilt: /\(if built\)/i.test(title),
        twoWindow: /\(two windows\)/i.test(title),
      });
    }
  }
  return chapters;
}
