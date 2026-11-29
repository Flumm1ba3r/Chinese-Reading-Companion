/**
 * Converts CC-CEDICT numbered pinyin ("lu:4", "xiao3", "de5") to tone marks ("lǜ", "xiǎo", "de").
 * Standard placement: a or e takes the mark; in "ou" the o does; otherwise the last vowel.
 */
const MARKS: Record<string, string[]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
};

export function syllableToMarks(numbered: string): string {
  const match = /^([a-zü:]+?)([1-5])?$/i.exec(numbered.trim());
  if (!match) return numbered;
  const upper = /^[A-Z]/.test(numbered);
  let body = match[1]!.toLowerCase().replace(/u:|v/g, 'ü');
  const tone = Number(match[2] ?? 5);
  if (tone >= 1 && tone <= 4) {
    const vowels = [...body].map((c, i) => ({ c, i })).filter(({ c }) => c in MARKS);
    const target =
      vowels.find(({ c }) => c === 'a' || c === 'e') ??
      (body.includes('ou') ? vowels.find(({ c }) => c === 'o') : undefined) ??
      vowels.at(-1);
    if (target) body = body.slice(0, target.i) + MARKS[target.c]![tone - 1] + body.slice(target.i + 1);
  }
  return upper ? body[0]!.toUpperCase() + body.slice(1) : body;
}

export function numberedToMarks(pinyin: string): string {
  return pinyin.split(/\s+/).filter(Boolean).map(syllableToMarks).join(' ');
}
