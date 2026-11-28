import { Fragment } from 'react';
import { countHan } from '../../schemas/story.checks';
import type { Sentence, Token } from '../../schemas/story.schema';
import { pairCharacters } from '../../domain/pinyin';

export type StoryView = 'chinese' | 'pinyin' | 'english' | 'learning';

export interface TokenRef {
  sentence: number;
  token: number;
}

/** Groups sentence indexes into paragraphs using each sentence's `paragraphEnd` flag. */
export function paragraphIndexes(sentences: Sentence[]): number[][] {
  const result: number[][] = [[]];
  sentences.forEach((s, i) => {
    result.at(-1)!.push(i);
    if (s.paragraphEnd) result.push([]);
  });
  return result.filter((p) => p.length > 0);
}

function TokenButton({
  token,
  showPinyin,
  highlight,
  selected,
  onSelect,
}: {
  token: Token;
  showPinyin: boolean;
  highlight: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  if (countHan(token.text) === 0) {
    return <span className={showPinyin ? 'align-baseline' : undefined}>{token.text}</span>;
  }
  const isVocab = highlight && token.vocab !== undefined;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`${token.text}${token.pinyin ? `, ${token.pinyin}` : ''}`}
      aria-pressed={selected}
      className={[
        'rounded-sm px-px transition-colors hover:bg-accent-50 focus-visible:bg-accent-50 dark:hover:bg-accent-700/30',
        isVocab ? 'underline decoration-accent-600/60 decoration-2 underline-offset-[6px]' : '',
        selected ? 'bg-accent-100 dark:bg-accent-700/40' : '',
      ].join(' ')}
    >
      {showPinyin ? (
        pairCharacters(token.text, token.pinyin).map((p, i) => (
          <ruby key={i} className="[ruby-position:over]">
            {p.char}
            <rt
              className={`font-sans text-[0.5em] tracking-normal text-stone-500 dark:text-stone-400 ${token.pinyinUncertain ? 'italic underline decoration-dotted' : ''}`}
            >
              {p.syllable ?? ''}
            </rt>
          </ruby>
        ))
      ) : (
        token.text
      )}
    </button>
  );
}

/** Punctuation that must not start a line, and punctuation that must not end one. */
const CLOSING = /^[，。！？：；、”’）》…—,.!?:;)]+$/u;
const OPENING = /^[“‘（《(]+$/u;

/**
 * Groups token indexes so that closing punctuation stays with the word before it and opening
 * punctuation with the word after it. Each group is rendered unbreakable.
 */
export function lineGroups(tokens: Token[]): number[][] {
  const groups: number[][] = [];
  let pendingOpen: number[] = [];
  tokens.forEach((token, i) => {
    if (OPENING.test(token.text)) {
      pendingOpen.push(i);
    } else if (CLOSING.test(token.text) && groups.length > 0 && pendingOpen.length === 0) {
      groups.at(-1)!.push(i);
    } else {
      groups.push([...pendingOpen, i]);
      pendingOpen = [];
    }
  });
  if (pendingOpen.length > 0) groups.push(pendingOpen);
  return groups;
}

function SentenceTokens({
  sentence,
  index,
  showPinyin,
  highlight,
  selected,
  onSelect,
}: {
  sentence: Sentence;
  index: number;
  showPinyin: boolean;
  highlight: boolean;
  selected?: TokenRef;
  onSelect: (ref: TokenRef) => void;
}) {
  return (
    <>
      {lineGroups(sentence.tokens).map((group) => {
        const parts = group.map((t) => (
          <TokenButton
            key={t}
            token={sentence.tokens[t]!}
            showPinyin={showPinyin}
            highlight={highlight}
            selected={selected?.sentence === index && selected.token === t}
            onSelect={() => onSelect({ sentence: index, token: t })}
          />
        ));
        return group.length === 1 ? parts : (
          <span key={group[0]} className="whitespace-nowrap">
            {parts}
          </span>
        );
      })}
    </>
  );
}

export function StoryText({
  sentences,
  view,
  highlightVocabulary,
  selected,
  onSelect,
}: {
  sentences: Sentence[];
  view: StoryView;
  highlightVocabulary: boolean;
  selected?: TokenRef;
  onSelect: (ref: TokenRef) => void;
}) {
  const paragraphs = paragraphIndexes(sentences);

  if (view === 'english') {
    return (
      <div lang="en" className="space-y-4 text-lg leading-relaxed text-stone-800 dark:text-stone-200">
        {paragraphs.map((p, i) => (
          <p key={i}>{p.map((s) => sentences[s]!.english).join(' ')}</p>
        ))}
      </div>
    );
  }

  if (view === 'learning') {
    return (
      <ol className="space-y-5">
        {sentences.map((sentence, s) => (
          <li key={s} className={sentence.paragraphEnd ? 'border-b border-stone-200 pb-5 dark:border-stone-800' : undefined}>
            <p lang="zh-CN" className="hanzi text-xl leading-[2.6] sm:text-2xl sm:leading-[2.6]">
              <SentenceTokens sentence={sentence} index={s} showPinyin highlight={highlightVocabulary} selected={selected} onSelect={onSelect} />
            </p>
            <p lang="en" className="mt-1 text-stone-600 dark:text-stone-400">
              {sentence.english}
            </p>
          </li>
        ))}
      </ol>
    );
  }

  const showPinyin = view === 'pinyin';
  return (
    <div
      lang="zh-CN"
      className={`hanzi space-y-6 text-xl sm:text-2xl ${showPinyin ? 'leading-[2.6] sm:leading-[2.6]' : 'leading-loose sm:leading-loose'}`}
    >
      {paragraphs.map((p, i) => (
        <p key={i}>
          {p.map((s) => (
            <Fragment key={s}>
              <SentenceTokens
                sentence={sentences[s]!}
                index={s}
                showPinyin={showPinyin}
                highlight={highlightVocabulary}
                selected={selected}
                onSelect={onSelect}
              />
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  );
}
