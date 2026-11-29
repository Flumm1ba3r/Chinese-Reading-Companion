import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cedictEntries } from './cedict';
import type { CharacterDictionary, Story } from '../../src/schemas/story.schema';
import { isHan, storyText } from '../../src/schemas/story.checks';
import { CONTENT_DIR, writeJson } from './content';
import { numberedToMarks } from './numbered-pinyin';

export const DICTIONARY_FILE = path.join(CONTENT_DIR, 'characters.json');
const MAX_READINGS = 4;
const MAX_MEANINGS = 5;

/** Cross-references and archaic forms say little to a learner; they are dropped when a real meaning exists. */
const UNHELPFUL = /^(old |archaic |Japanese |erroneous |unofficial )?variant of |^\(old\)|^\(archaic\)|^see also |^CL:/i;

/** "什麼|什么[shen2 me5]" → "什么 (shén me)": keep the simplified form and show tone marks. */
export function cleanMeaning(meaning: string): string {
  return meaning.replace(/(?:[^\s|[\]()"]+\|)?([^\s|[\]()"]+)\[([^\]]+)\]/g, (_m, simplified: string, py: string) => `${simplified} (${numberedToMarks(py)})`);
}

export function lookupCharacter(char: string): CharacterDictionary['characters'][string] | undefined {
  const entries = cedictEntries(char).map((e) => ({ pinyin: e.numbered, english: e.english }));
  if (entries.length === 0) return undefined;
  const readings = new Map<string, string[]>();
  // Common (lower-case) readings first; capitalised entries are names and places.
  const ordered = [...entries].sort((a, b) => Number(/^[A-Z]/.test(a.pinyin)) - Number(/^[A-Z]/.test(b.pinyin)));
  for (const e of ordered) {
    const pinyin = numberedToMarks(e.pinyin);
    const key = pinyin.toLowerCase();
    const meanings = readings.get(key) ?? [];
    for (const m of e.english.map(cleanMeaning)) if (!meanings.includes(m)) meanings.push(m);
    readings.set(key, meanings);
  }
  const result = [...readings.entries()]
    .map(([pinyin, meanings]) => {
      const useful = meanings.filter((m) => !UNHELPFUL.test(m));
      return { pinyin, meanings: (useful.length > 0 ? useful : meanings).slice(0, MAX_MEANINGS) };
    })
    .filter((r) => !r.meanings.every((m) => UNHELPFUL.test(m)) || readings.size === 1)
    .slice(0, MAX_READINGS);
  return result.length > 0 ? result : undefined;
}

function hskCharacters(): string[] {
  const words = (JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../data/hsk-words.json'), 'utf8')) as { words: Record<string, unknown> }).words;
  return Object.keys(words).flatMap((w) => [...w]);
}

/** The dictionary for every HSK character plus every character used in the given stories. */
export function buildCharacterDictionary(stories: Story[]): CharacterDictionary {
  const chars = new Set([...hskCharacters(), ...stories.flatMap((s) => [...storyText(s)])].filter(isHan));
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
