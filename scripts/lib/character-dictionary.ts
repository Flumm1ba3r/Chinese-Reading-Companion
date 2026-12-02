import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cedictEntries } from './cedict';
import type { CharacterDictionary, Story } from '../../src/schemas/story.schema';
import { isHan, storyText } from '../../src/schemas/story.checks';
import { CONTENT_DIR, writeJson } from './content';
import { numberedToMarks } from './numbered-pinyin';

export const DICTIONARY_FILE = path.join(CONTENT_DIR, 'characters.json');
const MAX_READINGS = 4;
const MAX_MEANINGS = 6;

/**
 * Senses that say little to a learner: cross-references, archaic/old forms and slang. They are dropped
 * when the reading has an ordinary meaning as well.
 */
const UNHELPFUL =
  /^(old |archaic |Japanese |erroneous |unofficial )?variant of |^\((old|archaic|literary|slang|vulgar|dialect)\)|^see also |^used in |^also (pr\.|written) /i;

/** "什麼|什么[shen2 me5]" → "什么 (shén me)": keep the simplified form and show tone marks. */
export function cleanMeaning(meaning: string): string {
  return meaning
    .replace(/(?:[^\s|[\]()",]+\|)?([^\s|[\]()",]+)\[([^\]]+)\]/g, (_m, simplified: string, py: string) => `${simplified} (${numberedToMarks(py)})`)
    .trim();
}

/**
 * Splits CC-CEDICT measure-word notes ("CL:張|张[zhang1]", also inside parentheses) out of the meanings,
 * so "张 (zhāng)" is shown as the measure word, not as a meaning.
 */
export function splitMeasureWords(english: string[]): { meanings: string[]; measureWords: string[] } {
  const meanings: string[] = [];
  const measureWords: string[] = [];
  const addMeasures = (list: string) => {
    for (const part of list.split(',')) {
      const cleaned = cleanMeaning(part.trim());
      if (cleaned && !measureWords.includes(cleaned)) measureWords.push(cleaned);
    }
  };
  for (const raw of english) {
    const whole = /^CL:(.+)$/.exec(raw.trim());
    if (whole) {
      addMeasures(whole[1]!);
      continue;
    }
    const inline = raw.replace(/\s*\(CL:([^)]+)\)/g, (_m, list: string) => {
      addMeasures(list);
      return '';
    });
    // "legume; pulse (variant of 豆[dou4])" → drop the trailing cross-reference.
    const text = cleanMeaning(inline.replace(/\s*\((old |archaic )?variant of [^)]*\)/gi, ''));
    if (text) meanings.push(text);
  }
  return { meanings, measureWords };
}

export function lookupCharacter(char: string): CharacterDictionary['characters'][string] | undefined {
  const entries = cedictEntries(char).map((e) => ({ pinyin: e.numbered, ...splitMeasureWords(e.english) }));
  if (entries.length === 0) return undefined;
  // Common (lower-case) readings before names; within a reading, the fuller entry first: for 后 the entry
  // "back; behind; rear; afterwards; after; later" comes before "empress; queen".
  const ordered = [...entries].sort(
    (a, b) =>
      Number(/^[A-Z]/.test(a.pinyin)) - Number(/^[A-Z]/.test(b.pinyin)) ||
      b.meanings.filter((m) => !UNHELPFUL.test(m)).length - a.meanings.filter((m) => !UNHELPFUL.test(m)).length,
  );
  const readings = new Map<string, { pinyin: string; meanings: string[]; measureWords: string[] }>();
  for (const e of ordered) {
    const pinyin = numberedToMarks(e.pinyin);
    const key = pinyin.toLowerCase();
    const reading = readings.get(key) ?? { pinyin: key, meanings: [], measureWords: [] };
    for (const m of e.meanings) if (!reading.meanings.includes(m)) reading.meanings.push(m);
    for (const m of e.measureWords) if (!reading.measureWords.includes(m)) reading.measureWords.push(m);
    readings.set(key, reading);
  }
  const result = [...readings.values()]
    .map((r) => {
      const useful = r.meanings.filter((m) => !UNHELPFUL.test(m));
      return {
        pinyin: r.pinyin,
        meanings: (useful.length > 0 ? useful : r.meanings).slice(0, MAX_MEANINGS),
        ...(r.measureWords.length > 0 ? { measureWords: r.measureWords.slice(0, 3) } : {}),
        useful: useful.length > 0,
      };
    })
    .filter((r) => r.useful || readings.size === 1)
    .map(({ useful: _useful, ...r }) => r)
    .filter((r) => r.meanings.length > 0)
    .slice(0, MAX_READINGS);
  return result.length > 0 ? result : undefined;
}

function hskCharacters(): string[] {
  const words = (JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../data/hsk-words.json'), 'utf8')) as { words: Record<string, unknown> }).words;
  return Object.keys(words).flatMap((w) => [...w]);
}

/** The dictionary for every HSK character plus every character used in the given stories. */
export function buildCharacterDictionary(stories: Story[]): CharacterDictionary {
  const chars = new Set([...hskCharacters(), ...stories.flatMap((s) => [...s.title, ...storyText(s)])].filter(isHan));
  const characters: CharacterDictionary['characters'] = {};
  for (const c of [...chars].sort()) {
    const entry = lookupCharacter(c);
    if (entry) characters[c] = entry;
  }
  return {
    schemaVersion: 1,
    source: 'CC-CEDICT (https://www.mdbg.net/chinese/dictionary?page=cc-cedict), via the cedict-json package',
    license: 'CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)',
    characters,
  };
}

export async function writeCharacterDictionary(stories: Story[], file = DICTIONARY_FILE): Promise<boolean> {
  return writeJson(file, buildCharacterDictionary(stories));
}
