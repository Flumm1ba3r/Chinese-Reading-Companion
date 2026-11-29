import cedict from 'cedict-json';
import { numberedToMarks } from './numbered-pinyin';

/** CC-CEDICT entries by simplified form, with readings converted to tone marks. Loaded once. */
let index: Map<string, { pinyin: string; numbered: string; english: string[] }[]> | null = null;

export function cedictEntries(word: string) {
  if (!index) {
    index = new Map();
    for (const e of cedict) {
      const list = index.get(e.simplified) ?? [];
      list.push({ pinyin: numberedToMarks(e.pinyin), numbered: e.pinyin, english: e.english });
      index.set(e.simplified, list);
    }
  }
  return index.get(word) ?? [];
}

/** True when CC-CEDICT lists exactly this reading (tone marks, neutral tones included) for the word. */
export function isDictionaryReading(word: string, pinyin: string): boolean {
  const target = pinyin.toLowerCase().replace(/\s+/g, ' ').trim();
  return cedictEntries(word).some((e) => e.pinyin.toLowerCase() === target);
}
