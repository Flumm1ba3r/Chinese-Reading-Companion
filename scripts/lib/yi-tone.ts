import type { Story, Token } from '../../src/schemas/story.schema';
import { syllables } from '../../src/schemas/story.checks';
import { toneOf } from '../../src/domain/pinyin';

const YI_SPOKEN = /^y[íì]$/i;

/**
 * Stories store the dictionary tone of 一 (yī) and explain spoken changes in a note. Models often write the
 * spoken form instead (一个 yí ge, 一直 yì zhí). This restores yī and adds the note. The spoken tone follows the
 * next syllable (yí before a fourth tone, yì before others); before a neutral or unknown syllable the model's
 * own choice is kept for the note. Readings the model already wrote as yī are left alone.
 */
export function normaliseYiTones(story: Story): number {
  let changed = 0;
  for (const sentence of story.sentences) {
    const tokens = sentence.tokens;
    tokens.forEach((token, t) => {
      if (!token.pinyin || !token.text.includes('一')) return;
      const parts = syllables(token.pinyin);
      const chars = [...token.text];
      if (parts.length !== chars.length) return;
      const notes: string[] = [];
      chars.forEach((char, i) => {
        if (char !== '一' || !YI_SPOKEN.test(parts[i]!)) return;
        const next = nextSyllable(tokens, t, i);
        const nextTone = next ? toneOf(next.syllable) : 5;
        const spoken = nextTone === 4 ? 'yí' : nextTone >= 1 && nextTone <= 3 ? 'yì' : parts[i]!.toLowerCase();
        const before = next ? ` before ${next.char} (${next.syllable})` : '';
        notes.push(`一 is usually read ${spoken} here${before}. The dictionary tone is yī.`);
        parts[i] = 'yī';
        changed++;
      });
      if (notes.length === 0) return;
      token.pinyin = parts.join(' ');
      token.pinyinNote = token.pinyinNote ? `${token.pinyinNote} ${notes.join(' ')}` : notes.join(' ');
    });
  }
  for (const v of story.vocabulary) v.pinyin = restoreYi(v.word, v.pinyin);
  return changed;
}

/** The pinyin of a word with the dictionary tone of 一 restored (一边 "yì biān" → "yī biān"). */
export function restoreYi(word: string, pinyin: string): string {
  if (!word.includes('一')) return pinyin;
  const parts = syllables(pinyin);
  const chars = [...word];
  if (parts.length !== chars.length) return pinyin;
  return parts.map((p, i) => (chars[i] === '一' && YI_SPOKEN.test(p) ? 'yī' : p)).join(' ');
}

function nextSyllable(tokens: Token[], tokenIndex: number, charIndex: number): { char: string; syllable: string } | undefined {
  const token = tokens[tokenIndex]!;
  const chars = [...token.text];
  const parts = token.pinyin ? syllables(token.pinyin) : [];
  if (charIndex + 1 < chars.length) return parts[charIndex + 1] ? { char: chars[charIndex + 1]!, syllable: parts[charIndex + 1]! } : undefined;
  const following = tokens[tokenIndex + 1];
  if (!following?.pinyin) return undefined; // punctuation or end of sentence
  return { char: [...following.text][0]!, syllable: syllables(following.pinyin)[0]! };
}
