import type { Story } from '../../src/schemas/story.schema';
import { lookupHsk } from './hsk';

/** At most this many distinct words above the level in the story text; the title may have none. */
export const MAX_HARD_WORDS = 5;

/** Highest HSK level a word may have for a story at this level: one above the target (HSK 3 → up to HSK 4). */
export function maxWordLevel(targetLevel: number): number {
  return Math.min(6, Math.max(1, Math.round(targetLevel))) + 1;
}

/**
 * HSK 2.0 level of a word; for words only on the HSK 3.0 list, that level (7 = HSK 7–9, beyond HSK 6).
 * Null when the word is on neither list (often a transparent compound such as 河边), which is not judged.
 */
export function wordLevel(word: string): number | null {
  const hsk = lookupHsk(word);
  return hsk?.level ?? hsk?.level3 ?? null;
}

export interface LevelReport {
  /** Distinct words above the level in the story text, with their level. */
  text: { word: string; level: number }[];
  /** Words above the level in the title. */
  title: { word: string; level: number }[];
}

export function levelReport(story: Pick<Story, 'title' | 'sentences'>, targetLevel: number): LevelReport {
  const max = maxWordLevel(targetLevel);
  const hard = (word: string) => {
    const level = wordLevel(word);
    return level !== null && level > max ? { word, level } : null;
  };
  const text = new Map<string, { word: string; level: number }>();
  for (const s of story.sentences) {
    for (const t of s.tokens) {
      const h = t.pinyin ? hard(t.text) : null;
      if (h) text.set(h.word, h);
    }
  }
  // The title is not segmented, so check every 2–4 character stretch of it against the word lists.
  const title = new Map<string, { word: string; level: number }>();
  const chars = [...story.title];
  for (let len = 4; len >= 2; len--) {
    for (let i = 0; i + len <= chars.length; i++) {
      const word = chars.slice(i, i + len).join('');
      const h = hard(word);
      if (h && ![...title.keys()].some((w) => w.includes(word))) title.set(word, h);
    }
  }
  for (const h of text.values()) if (story.title.includes(h.word) && ![...title.keys()].some((w) => w.includes(h.word))) title.set(h.word, h);
  return { text: [...text.values()], title: [...title.values()] };
}

const describe = (words: { word: string; level: number }[]) =>
  words.map((w) => `${w.word} (${w.level >= 7 ? 'HSK 7–9' : `HSK ${w.level}`})`).join(', ');

/** Problems to send back to the model, and the same facts as warnings for the published story. */
export function levelProblems(report: LevelReport, targetLevel: number): string[] {
  const max = maxWordLevel(targetLevel);
  const problems: string[] = [];
  if (report.title.length > 0) {
    problems.push(`the title uses words above HSK ${max}: ${describe(report.title)}. Use a title with easier words.`);
  }
  if (report.text.length > MAX_HARD_WORDS) {
    problems.push(
      `the story uses ${report.text.length} words above HSK ${max} (at most ${MAX_HARD_WORDS} allowed): ${describe(report.text)}. Replace most of them with easier words.`,
    );
  }
  return problems;
}
