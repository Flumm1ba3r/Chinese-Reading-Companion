import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * HSK word levels from the MIT-licensed "Complete HSK Vocabulary" dataset (see scripts/data/).
 * The app uses HSK 2.0 levels (1–6), matching its 1.0–6.0 level scale.
 */
interface HskFile {
  words: Record<string, [number, number, string[]]>;
}

let cache: HskFile['words'] | null = null;
function words() {
  cache ??= (JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../data/hsk-words.json'), 'utf8')) as HskFile).words;
  return cache;
}

export interface HskInfo {
  /** HSK 2.0 level 1–6, or null when the word is not on the HSK 2.0 list. */
  level: number | null;
  /** HSK 3.0 level 1–7 (7 = levels 7–9), or null. */
  level3: number | null;
  pinyin: string[];
}

export function lookupHsk(word: string): HskInfo | null {
  const entry = words()[word];
  if (!entry) return null;
  return { level: entry[0] || null, level3: entry[1] || null, pinyin: entry[2] };
}
