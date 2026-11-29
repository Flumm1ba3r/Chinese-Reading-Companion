import type { Story } from './story.schema';

/** Content rules beyond the shape checked by the Zod schema. */
export interface ContentIssue {
  severity: 'error' | 'warning';
  message: string;
}

const HAN = /\p{Script=Han}/u;
const HAN_GLOBAL = /\p{Script=Han}/gu;

export const STORY_LENGTH = { min: 200, max: 260, hardMin: 170, hardMax: 320 } as const;

export function countHan(text: string): number {
  return text.match(HAN_GLOBAL)?.length ?? 0;
}

export function isHan(char: string): boolean {
  return HAN.test(char);
}

export function storyText(story: Pick<Story, 'sentences'>): string {
  return story.sentences.map((s) => s.chinese).join('');
}

/** Splits token pinyin into syllables ("cān guǎn" -> ["cān", "guǎn"]). */
export function syllables(pinyin: string): string[] {
  return pinyin.trim().split(/\s+/).filter(Boolean);
}

export function checkStoryContent(story: Story): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const error = (message: string) => issues.push({ severity: 'error', message });
  const warn = (message: string) => issues.push({ severity: 'warning', message });

  const vocabWords = new Set(story.vocabulary.map((v) => v.word));
  if (vocabWords.size !== story.vocabulary.length) error('vocabulary contains duplicate words');

  story.sentences.forEach((sentence, i) => {
    const joined = sentence.tokens.map((t) => t.text).join('');
    if (joined !== sentence.chinese) {
      error(`sentence ${i + 1}: tokens "${joined}" do not match the sentence "${sentence.chinese}"`);
    }
    sentence.tokens.forEach((token) => {
      const han = countHan(token.text);
      if (han > 0) {
        if (han !== [...token.text].length) {
          error(`sentence ${i + 1}: token "${token.text}" mixes Chinese characters with other text`);
        }
        if (!token.pinyin) {
          error(`sentence ${i + 1}: token "${token.text}" has no pinyin`);
        } else if (syllables(token.pinyin).length !== han) {
          error(
            `sentence ${i + 1}: token "${token.text}" has ${han} characters but pinyin "${token.pinyin}"`,
          );
        }
      } else if (token.pinyin) {
        error(`sentence ${i + 1}: non-Chinese token "${token.text}" should not have pinyin`);
      }
      if (token.vocab && !vocabWords.has(token.vocab)) {
        error(`sentence ${i + 1}: token "${token.text}" links to missing vocabulary "${token.vocab}"`);
      }
    });
  });

  const text = storyText(story);
  const length = countHan(text);
  if (length < STORY_LENGTH.hardMin || length > STORY_LENGTH.hardMax) {
    error(`story has ${length} Chinese characters (allowed ${STORY_LENGTH.hardMin}–${STORY_LENGTH.hardMax})`);
  } else if (length < STORY_LENGTH.min || length > STORY_LENGTH.max) {
    warn(`story has ${length} Chinese characters (target ${STORY_LENGTH.min}–${STORY_LENGTH.max})`);
  }

  for (const v of story.vocabulary) {
    if (!text.includes(v.word)) error(`vocabulary "${v.word}" does not appear in the story`);
    if (syllables(v.pinyin).length !== countHan(v.word)) {
      error(`vocabulary "${v.word}" pinyin "${v.pinyin}" does not match its characters`);
    }
    if (v.hskSource === 'list' && v.hskLevel === null) error(`vocabulary "${v.word}" is from the list but has no level`);
    if (v.hskSource === 'none' && v.hskLevel !== null) error(`vocabulary "${v.word}" is off-list but has a level`);
    for (const part of v.characterBreakdown ?? []) {
      if (!v.word.includes(part.character)) {
        error(`vocabulary "${v.word}" breakdown mentions "${part.character}", which is not in the word`);
      }
    }
  }
  if (story.vocabulary.length === 0) warn('story has no target vocabulary');

  const seenChars = new Set<string>();
  for (const c of story.characters) {
    if (!isHan(c.character)) error(`character entry "${c.character}" is not a Chinese character`);
    if (seenChars.has(c.character)) error(`character "${c.character}" is listed twice`);
    seenChars.add(c.character);
    if (!text.includes(c.character)) warn(`character "${c.character}" does not appear in the story`);
  }

  for (const g of story.grammar) {
    if (!text.includes(g.storyExample.chinese.replace(/[。！？，]$/u, ''))) {
      warn(`grammar "${g.pattern}" story example is not quoted exactly from the story`);
    }
  }

  const opening = (text.match(/“/g) ?? []).length;
  const closing = (text.match(/”/g) ?? []).length;
  if (opening !== closing) error(`quotation marks are unbalanced (${opening} “ and ${closing} ”)`);

  story.questions.forEach((q, i) => {
    if (new Set(q.options).size !== q.options.length) error(`question ${i + 1} has duplicate options`);
  });

  if (story.pathStep !== undefined && story.pathId === undefined) error('pathStep is set without pathId');

  return issues;
}

export function hasErrors(issues: ContentIssue[]): boolean {
  return issues.some((i) => i.severity === 'error');
}
