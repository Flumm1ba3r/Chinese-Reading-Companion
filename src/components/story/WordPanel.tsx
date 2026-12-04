import { useState, type ReactNode } from 'react';
import { BottomSheet } from '../BottomSheet';
import { isHan } from '../../schemas/story.checks';
import type { CharacterDictionary, Example, Story, Token, Vocabulary } from '../../schemas/story.schema';
import { pairCharacters, sandhiHints } from '../../domain/pinyin';
import { useCharacterDictionary } from '../../content/hooks';

export function hskLabel(v: Pick<Vocabulary, 'hskLevel' | 'hskSource'>): string {
  if (v.hskSource === 'none' || v.hskLevel === null) return 'Outside HSK list / level uncertain';
  if (v.hskSource === 'estimate') return `HSK ${v.hskLevel} (estimate, not checked against the list)`;
  return `HSK ${v.hskLevel}`;
}

const INTRODUCTION: Record<Vocabulary['introduction'], string> = {
  new: 'New in this story',
  previous: 'Introduced in an earlier story',
  review: 'Review word',
};

function Pill({ children, tone = 'stone' }: { children: ReactNode; tone?: 'stone' | 'accent' | 'amber' }) {
  const colours = {
    stone: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
    accent: 'bg-accent-50 text-accent-700 dark:bg-accent-700/30 dark:text-accent-100',
    amber: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100',
  };
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colours[tone]}`}>{children}</span>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="mb-1 text-xs font-semibold tracking-wide text-stone-600 dark:text-stone-400 uppercase">{title}</h3>
      {children}
    </section>
  );
}

export function ExampleBlock({ example }: { example: Example }) {
  return (
    <div>
      <p lang="zh-CN" className="hanzi text-lg">
        {example.chinese}
      </p>
      <p className="text-sm text-stone-600 dark:text-stone-400">{example.pinyin}</p>
      <p className="text-sm">{example.english}</p>
    </div>
  );
}

export interface CharacterToSave {
  char: string;
  pinyin: string;
  meaning: string;
}

/**
 * The dictionary reading and meanings of a character, for saving it as its own review card. The reading
 * used in the word comes first; a neutral tone in the word (子 in 饺子, zi) falls back to the dictionary
 * reading (zǐ).
 */
export function characterToSave(
  story: Story,
  token: Token,
  char: string,
  syllable: string | undefined,
  dictionary: CharacterDictionary | undefined,
): CharacterToSave | null {
  const here = syllable?.toLowerCase();
  const entry = story.characters.find((c) => c.character === char);
  const readings = dictionary?.characters[char] ?? [];
  const reading = readings.find((r) => r.pinyin.toLowerCase() === here) ?? readings[0];
  const pinyin = entry?.pinyin.find((p) => p.toLowerCase() === here) ?? (readings.some((r) => r.pinyin.toLowerCase() === here) ? here : undefined) ?? entry?.pinyin[0] ?? reading?.pinyin ?? syllable;
  if (!pinyin) return null;
  const role = story.vocabulary.find((v) => v.word === token.vocab)?.characterBreakdown?.find((b) => b.character === char);
  const meaning = entry ? entry.meanings.slice(0, 3).join('; ') : reading ? reading.meanings.slice(0, 3).join('; ') : (role?.meaning ?? '');
  return { char, pinyin, meaning };
}

function PronunciationNotes({ token }: { token: Token }) {
  const hints = sandhiHints(token.text, token.pinyin);
  if (!token.pinyinNote && !token.pinyinUncertain && hints.length === 0) return null;
  return (
    <Section title="Pronunciation">
      <ul className="space-y-1 text-sm">
        {token.pinyinUncertain && (
          <li className="text-amber-800 dark:text-amber-200">This reading could not be verified; it may be pronounced differently here.</li>
        )}
        {token.pinyinNote && <li>{token.pinyinNote}</li>}
        {hints.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">The pinyin shown is the dictionary tone.</p>
    </Section>
  );
}

function CharacterView({ story, token, char, syllable }: { story: Story; token: Token; char: string; syllable?: string }) {
  const entry = story.characters.find((c) => c.character === char);
  const vocab = story.vocabulary.find((v) => v.word === token.vocab);
  const role = vocab?.characterBreakdown?.find((b) => b.character === char);
  const multiChar = [...token.text].length > 1;
  return (
    <>
      {multiChar && (
        <Section title={`In ${token.text}`}>
          {role ? (
            <p>
              {syllable && <span className="mr-2 text-stone-600 dark:text-stone-400">{syllable}</span>}
              {role.meaning}
            </p>
          ) : (
            syllable && <p className="text-stone-600 dark:text-stone-400">Read {syllable} here.</p>
          )}
        </Section>
      )}
      {entry ? (
        <>
          <Section title="Readings">
            <p>{entry.pinyin.join(', ')}</p>
            {entry.pinyin.length > 1 && <p className="text-xs text-stone-600 dark:text-stone-400">This character has more than one reading.</p>}
          </Section>
          <Section title="Meanings">
            <p>{entry.meanings.join('; ')}</p>
          </Section>
          {entry.commonWords.length > 0 && (
            <Section title="Common words">
              <ul className="space-y-1">
                {entry.commonWords.map((w) => (
                  <li key={w.word}>
                    <span lang="zh-CN" className="hanzi">
                      {w.word}
                    </span>{' '}
                    <span className="text-sm text-stone-600 dark:text-stone-400">{w.pinyin}</span> – {w.meaning}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </>
      ) : (
        <DictionaryEntry char={char} syllable={syllable} />
      )}
    </>
  );
}

/** Readings from the CC-CEDICT character dictionary, with the reading used here listed first. */
function DictionaryEntry({ char, syllable }: { char: string; syllable?: string }) {
  const dictionary = useCharacterDictionary();
  if (dictionary.status === 'loading') return <p className="mt-5 text-sm text-stone-600 dark:text-stone-400">Looking up {char}…</p>;
  if (dictionary.status === 'error') {
    return (
      <div role="alert" className="mt-5 text-sm">
        <p>The character dictionary could not be loaded{syllable ? `; here ${char} is read ${syllable}` : ''}.</p>
        {dictionary.error.kind === 'network' && (
          <button type="button" onClick={dictionary.retry} className="mt-2 rounded-lg border border-stone-300 px-3 py-1.5 font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800">
            Try again
          </button>
        )}
      </div>
    );
  }
  const readings = dictionary.data.characters[char];
  if (!readings) {
    return (
      <p className="mt-5 text-sm text-stone-600 dark:text-stone-400">
        No dictionary entry is available for {char}
        {syllable ? `. Here it is read ${syllable}.` : '.'}
      </p>
    );
  }
  const here = syllable?.toLowerCase();
  const ordered = [...readings].sort((a, b) => Number(b.pinyin.toLowerCase() === here) - Number(a.pinyin.toLowerCase() === here));
  return (
    <>
      <Section title={ordered.length > 1 ? 'Readings and meanings' : 'Meaning'}>
        <ul className="space-y-2">
          {ordered.map((r) => (
            <li key={r.pinyin}>
              <span className="font-medium">{r.pinyin}</span>
              {r.pinyin.toLowerCase() === here && ordered.length > 1 && (
                <span className="ml-2 text-xs text-accent-700 dark:text-accent-100">reading used here</span>
              )}
              <span className="block text-sm">{r.meanings.join('; ')}</span>
              {r.measureWords && (
                <span className="block text-xs text-stone-600 dark:text-stone-400">
                  Measure word{r.measureWords.length > 1 ? 's' : ''}: <span lang="zh-CN" className="hanzi">{r.measureWords.join(', ')}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      </Section>
      <p className="mt-4 text-xs text-stone-600 dark:text-stone-400">
        From the CC-CEDICT dictionary (CC BY-SA 4.0). General meanings; the word as a whole may mean something different.
      </p>
    </>
  );
}

function WordView({
  story,
  token,
  sentenceEnglish,
  onSelectChar,
}: {
  story: Story;
  token: Token;
  sentenceEnglish: string;
  onSelectChar: (index: number) => void;
}) {
  const vocab = story.vocabulary.find((v) => v.word === token.vocab);
  const chars = pairCharacters(token.text, token.pinyin);
  return (
    <>
      {vocab && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          <Pill tone={vocab.introduction === 'new' ? 'accent' : 'stone'}>{INTRODUCTION[vocab.introduction]}</Pill>
          <Pill tone={vocab.hskSource === 'list' ? 'stone' : 'amber'}>{hskLabel(vocab)}</Pill>
          {vocab.partOfSpeech && <Pill>{vocab.partOfSpeech}</Pill>}
        </div>
      )}

      {vocab && vocab.word !== token.text && (
        <p className="mb-3 text-sm text-stone-600 dark:text-stone-400">
          Contains the word{' '}
          <span lang="zh-CN" className="hanzi font-medium text-stone-900 dark:text-stone-100">
            {vocab.word}
          </span>{' '}
          ({vocab.pinyin}).
        </p>
      )}

      {vocab?.pinyinUncertain && (
        <p role="note" className="mb-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
          The reading {vocab.pinyin} differs from the HSK word list
          {vocab.listPinyin?.length ? ` (list: ${vocab.listPinyin.join(' / ')})` : ''}. It may be wrong; check a dictionary.
        </p>
      )}

      <Section title="Meaning">
        <p className="text-lg">{vocab ? vocab.meaning : (token.gloss ?? 'No explanation available for this word.')}</p>
      </Section>

      <Section title="In this story">
        <p>{vocab ? vocab.contextMeaning : token.gloss ? `Here: “${token.gloss}”.` : null}</p>
        <p className="mt-1 text-sm text-stone-600 italic dark:text-stone-400">{sentenceEnglish}</p>
      </Section>

      {vocab && (
        <Section title="Example">
          <ExampleBlock example={vocab.example} />
        </Section>
      )}

      <PronunciationNotes token={token} />

      {chars.length > 1 && (
        <Section title="Characters">
          <div className="flex flex-wrap gap-2">
            {chars.map((c, i) =>
              isHan(c.char) ? (
                <button
                  key={i}
                  type="button"
                  onClick={() => onSelectChar(i)}
                  aria-label={`Character ${c.char}${c.syllable ? `, ${c.syllable}` : ''}`}
                  className="flex min-w-14 flex-col items-center rounded-lg border border-stone-200 px-3 py-2 hover:border-accent-600 dark:border-stone-700"
                >
                  <span lang="zh-CN" className="hanzi text-2xl">
                    {c.char}
                  </span>
                  <span className="text-xs text-stone-600 dark:text-stone-400">{c.syllable}</span>
                </button>
              ) : null,
            )}
          </div>
        </Section>
      )}

      {!vocab && <p className="mt-5 text-xs text-stone-600 dark:text-stone-400">Quick gloss from the story; not one of this story's target words.</p>}
    </>
  );
}

/**
 * Save controls for a character the story has no entry for. Mounted only in the character view, so the
 * dictionary is fetched only once a character is opened (the entry above needs it then anyway). Waits for it
 * so the card gets its meaning; saves without one if it failed to load.
 */
function DictionaryCharacterActions({
  story,
  token,
  char,
  syllable,
  render,
}: {
  story: Story;
  token: Token;
  char: string;
  syllable?: string;
  render: (character: CharacterToSave) => ReactNode;
}) {
  const dictionary = useCharacterDictionary();
  if (dictionary.status === 'loading') return null;
  const character = characterToSave(story, token, char, syllable, dictionary.status === 'ready' ? dictionary.data : undefined);
  return character ? render(character) : null;
}

/** Explanation panel for a tapped word, with a drill-down into its characters. */
export function WordPanel({
  story,
  token,
  sentenceEnglish,
  onClose,
  actions,
  characterActions,
}: {
  story: Story;
  token: Token;
  sentenceEnglish: string;
  onClose: () => void;
  actions?: ReactNode;
  /** Controls shown under a single character of a longer word, e.g. to save the character for review. */
  characterActions?: (character: CharacterToSave) => ReactNode;
}) {
  const chars = pairCharacters(token.text, token.pinyin);
  // A single-character word goes straight to its character details below the word details.
  const [charIndex, setCharIndex] = useState<number | null>(null);
  const selectedChar = charIndex === null ? null : chars[charIndex];
  const footer =
    selectedChar && characterActions ? (
      story.characters.some((c) => c.character === selectedChar.char) ? (
        // The story has its own entry for this character: no dictionary needed.
        characterActions(characterToSave(story, token, selectedChar.char, selectedChar.syllable, undefined)!)
      ) : (
        <DictionaryCharacterActions story={story} token={token} char={selectedChar.char} syllable={selectedChar.syllable} render={characterActions} />
      )
    ) : undefined;

  const title = selectedChar ? (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => setCharIndex(null)}
        className="rounded-md px-1 text-sm text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
      >
        ← <span lang="zh-CN" className="hanzi">{token.text}</span>
        <span className="sr-only">Back to the word</span>
      </button>
      <span lang="zh-CN" className="hanzi text-4xl">
        {selectedChar.char}
      </span>
      <span className="text-stone-600 dark:text-stone-400">{selectedChar.syllable}</span>
    </div>
  ) : (
    <div>
      <p lang="zh-CN" className="hanzi text-4xl leading-tight">
        {token.text}
      </p>
      <p className="text-stone-600 dark:text-stone-400">
        {token.pinyin}
        {token.pinyinUncertain && <span className="ml-1 text-amber-700 dark:text-amber-300">(uncertain)</span>}
      </p>
    </div>
  );

  return (
    <BottomSheet open title={title} onClose={onClose} footer={selectedChar ? footer : actions}>
      {selectedChar ? (
        <CharacterView story={story} token={token} char={selectedChar.char} syllable={selectedChar.syllable} />
      ) : (
        <>
          <WordView story={story} token={token} sentenceEnglish={sentenceEnglish} onSelectChar={setCharIndex} />
          {chars.length === 1 && chars[0] && isHan(chars[0].char) && (
            <div className="mt-6 border-t border-stone-200 pt-4 dark:border-stone-800">
              <h3 className="mb-2 font-medium">
                Character <span lang="zh-CN" className="hanzi">{chars[0].char}</span>
              </h3>
              <CharacterView story={story} token={token} char={chars[0].char} syllable={chars[0].syllable} />
            </div>
          )}
        </>
      )}
    </BottomSheet>
  );
}
