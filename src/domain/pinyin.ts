import { syllables } from '../schemas/story.checks';

const TONE_MARKS: Record<string, 1 | 2 | 3 | 4> = {
  ā: 1, ē: 1, ī: 1, ō: 1, ū: 1, ǖ: 1,
  á: 2, é: 2, í: 2, ó: 2, ú: 2, ǘ: 2,
  ǎ: 3, ě: 3, ǐ: 3, ǒ: 3, ǔ: 3, ǚ: 3,
  à: 4, è: 4, ì: 4, ò: 4, ù: 4, ǜ: 4,
};

/** Tone of a tone-marked syllable: 1–4, or 5 for neutral (no mark). */
export function toneOf(syllable: string): 1 | 2 | 3 | 4 | 5 {
  for (const ch of syllable.toLowerCase().normalize('NFC')) {
    const tone = TONE_MARKS[ch];
    if (tone) return tone;
  }
  return 5;
}

/** Characters paired with their syllables. Only valid when the counts match (the content checks ensure this). */
export function pairCharacters(text: string, pinyin: string | undefined): { char: string; syllable?: string }[] {
  const chars = [...text];
  const parts = pinyin ? syllables(pinyin) : [];
  return chars.map((char, i) => ({ char, syllable: parts.length === chars.length ? parts[i] : undefined }));
}

/**
 * Tone-change hints for well-established rules that can be applied mechanically inside one word.
 * The stored (dictionary) pinyin is never changed; these are explanations shown next to it.
 * 一 is deliberately not handled here: whether it changes depends on its use (一月 yī yuè, 第一 dì yī),
 * so its changes are explained by the story's own pinyin notes instead.
 */
export function sandhiHints(text: string, pinyin: string | undefined): string[] {
  if (!pinyin) return [];
  const pairs = pairCharacters(text, pinyin);
  const hints: string[] = [];
  for (let i = 0; i < pairs.length - 1; i++) {
    const current = pairs[i]!;
    const next = pairs[i + 1]!;
    if (!current.syllable || !next.syllable) continue;
    if (current.char === '不' && toneOf(current.syllable) === 4 && toneOf(next.syllable) === 4) {
      hints.push(`不 is said bú before a fourth tone (${next.char} ${next.syllable}).`);
    } else if (toneOf(current.syllable) === 3 && toneOf(next.syllable) === 3) {
      hints.push(
        `Two third tones in a row: ${current.char} (${current.syllable}) is said with a rising, second-like tone before ${next.char} (${next.syllable}).`,
      );
    }
  }
  return hints;
}
