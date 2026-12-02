import { countHan, isHan, syllables } from '../../schemas/story.checks';
import type { Story, Token } from '../../schemas/story.schema';

/**
 * Splits the title into tappable words. A word that also appears in the story reuses that token (meaning,
 * pinyin, vocabulary link); anything else becomes single characters with their syllable from titlePinyin,
 * which the word panel explains from the character dictionary.
 */
export function titleTokens(story: Pick<Story, 'title' | 'titlePinyin' | 'sentences'>): Token[] {
  const known = new Map<string, Token>();
  for (const sentence of story.sentences) {
    for (const token of sentence.tokens) if (token.pinyin && !known.has(token.text)) known.set(token.text, token);
  }
  const chars = [...story.title];
  const titleSyllables = syllables(story.titlePinyin);
  const aligned = titleSyllables.length === countHan(story.title);
  const tokens: Token[] = [];
  let hanIndex = 0;
  for (let i = 0; i < chars.length; ) {
    let match: Token | undefined;
    for (let length = Math.min(6, chars.length - i); length >= 2 && !match; length--) {
      match = known.get(chars.slice(i, i + length).join(''));
    }
    if (match) {
      tokens.push(match);
      i += [...match.text].length;
      hanIndex += countHan(match.text);
      continue;
    }
    const char = chars[i]!;
    if (isHan(char)) {
      const single = known.get(char);
      const syllable = aligned ? titleSyllables[hanIndex]!.toLowerCase() : undefined;
      tokens.push(single ?? { text: char, ...(syllable ? { pinyin: syllable } : {}) });
      hanIndex++;
    } else {
      tokens.push({ text: char });
    }
    i++;
  }
  return tokens;
}

export function StoryTitle({ story, onSelect }: { story: Story; onSelect: (token: Token) => void }) {
  return (
    // The heading is named by the plain title; the words inside stay separately focusable buttons.
    <h1 lang="zh-CN" aria-label={story.title} className="hanzi text-3xl font-semibold">
      {titleTokens(story).map((token, i) =>
        token.pinyin ? (
          <button
            key={i}
            type="button"
            onClick={() => onSelect(token)}
            aria-label={`${token.text}, ${token.pinyin}`}
            className="rounded-sm px-px hover:bg-accent-50 focus-visible:bg-accent-50 dark:hover:bg-accent-700/30"
          >
            {token.text}
          </button>
        ) : (
          <span key={i}>{token.text}</span>
        ),
      )}
    </h1>
  );
}
