/**
 * Rebuilds scripts/data/hsk-words.json from the MIT-licensed "Complete HSK Vocabulary" dataset
 * (https://github.com/drkameleon/complete-hsk-vocabulary), pinned to a specific commit so the
 * result is reproducible. Only needed when updating the list: npm run build:hsk-data
 *
 * Output: { "<simplified word>": [hsk2Level, hsk3Level, ["pinyin", ...]] }, levels 0 when absent.
 * HSK 2.0 levels are 1–6; HSK 3.0 levels are 1–7 (7 = the combined 7–9 band).
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const COMMIT = '7ac65bf1a6387d35f1ade478906172a19311c7f9';
const URL = `https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/${COMMIT}/complete.min.json`;
const OUT = path.resolve(import.meta.dirname, 'data/hsk-words.json');

interface Entry {
  s: string;
  l: string[];
  f: { i: { y: string } }[];
}

const response = await fetch(URL);
if (!response.ok) throw new Error(`Download failed: ${response.status}`);
const entries = (await response.json()) as Entry[];

const level = (levels: string[], prefix: 'o' | 'n') =>
  Math.min(...levels.filter((l) => l.startsWith(prefix)).map((l) => Number(l.slice(1)) || 99), 99);

const words: Record<string, [number, number, string[]]> = {};
for (const e of entries.sort((a, b) => a.s.localeCompare(b.s))) {
  const old = level(e.l, 'o');
  const now = level(e.l, 'n');
  words[e.s] = [old === 99 ? 0 : old, now === 99 ? 0 : now, [...new Set(e.f.map((f) => f.i.y))]];
}
await writeFile(OUT, JSON.stringify({ source: URL, license: 'MIT, Copyright (c) 2026 Yanis Zafirópulos', words }) + '\n');
console.log(`${Object.keys(words).length} words written to ${path.relative(process.cwd(), OUT)}`);
