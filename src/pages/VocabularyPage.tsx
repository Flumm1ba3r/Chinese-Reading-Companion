import { useState } from 'react';
import { useLearningData } from '../data/LearningDataContext';
import { formatInterval, isDue } from '../data/srs';
import type { SavedWord } from '../data/types';
import { BottomSheet } from '../components/BottomSheet';
import { EmptyState, Loading, PageTitle } from '../components/Status';
import { LocalDataNote } from '../components/LocalDataNote';
import { ExampleBlock } from '../components/story/WordPanel';
import { href } from '../lib/router';

type Filter = 'all' | 'learning' | 'due' | 'known';

/**
 * Lower-case, tone marks and spaces removed, so "jinzhang" finds "jǐn zhāng". ü (with or without a tone
 * mark) becomes `umlaut` before tone marks are stripped, so it is not lost as a plain u.
 */
export function normaliseForSearch(text: string, umlaut: 'v' | 'u' = 'v'): string {
  return text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[üǖǘǚǜ]/g, umlaut)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '');
}

/** Matches Chinese, English, notes and pinyin; ü can be typed as v or u. */
export function matchesSearch(word: SavedWord, query: string): boolean {
  const q = normaliseForSearch(query);
  if (!q) return true;
  return [word.word, word.pinyin, word.meaning, word.note ?? ''].some(
    (field) => normaliseForSearch(field).includes(q) || normaliseForSearch(field, 'u').includes(q),
  );
}

function StatusLabel({ word, now }: { word: SavedWord; now: Date }) {
  if (word.status === 'known') return <span className="text-xs text-emerald-700 dark:text-emerald-300">Known</span>;
  if (isDue(word, now)) return <span className="text-xs font-medium text-accent-700 dark:text-accent-100">Due</span>;
  return <span className="text-xs text-stone-600 dark:text-stone-400">Review in {formatInterval(now, new Date(word.card.due))}</span>;
}

const action = 'rounded-lg border border-stone-300 px-3 py-2 text-sm font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800';

function WordDetail({ word, onClose }: { word: SavedWord; onClose: () => void }) {
  const { setWordStatus, updateNote, removeWord } = useLearningData();
  const [note, setNote] = useState(word.note ?? '');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const noteChanged = note.trim() !== (word.note ?? '');

  return (
    <BottomSheet
      open
      onClose={onClose}
      title={
        <div>
          <p lang="zh-CN" className="hanzi text-4xl leading-tight">
            {word.word}
          </p>
          <p className="text-stone-600 dark:text-stone-400">{word.pinyin}</p>
        </div>
      }
      footer={
        confirmRemove ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto text-sm">Remove this word and its review history?</p>
            <button type="button" className={action} onClick={() => setConfirmRemove(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800"
              onClick={() => {
                void removeWord(word.id);
                onClose();
              }}
            >
              Remove
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {word.status === 'known' ? (
              <button type="button" className={action} onClick={() => void setWordStatus(word.id, 'learning')}>
                Learn again
              </button>
            ) : (
              <button type="button" className={action} onClick={() => void setWordStatus(word.id, 'known')}>
                Mark as known
              </button>
            )}
            <button type="button" className={action} onClick={() => void setWordStatus(word.id, 'review-now')}>
              Review now
            </button>
            <button type="button" className={`${action} ml-auto text-red-700 dark:text-red-300`} onClick={() => setConfirmRemove(true)}>
              Remove…
            </button>
          </div>
        )
      }
    >
      <p className="text-lg">{word.meaning || <span className="text-stone-600 dark:text-stone-400">No meaning saved.</span>}</p>
      <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-stone-600 dark:text-stone-400">
        {word.partOfSpeech && <span>{word.partOfSpeech}</span>}
        {word.hskLabel && <span>{word.hskLabel}</span>}
        <span>
          {word.card.reps} review{word.card.reps === 1 ? '' : 's'}
          {word.card.lapses > 0 ? `, forgotten ${word.card.lapses}×` : ''}
        </span>
      </p>
      {word.example && (
        <section className="mt-5">
          <h3 className="mb-1 text-xs font-semibold tracking-wide text-stone-600 dark:text-stone-400 uppercase">Example</h3>
          <ExampleBlock example={word.example} />
        </section>
      )}
      {word.source && (
        <section className="mt-5">
          <h3 className="mb-1 text-xs font-semibold tracking-wide text-stone-600 dark:text-stone-400 uppercase">Where you met it</h3>
          <p lang="zh-CN" className="hanzi">
            {word.source.sentence}
          </p>
          <p className="text-sm text-stone-600 dark:text-stone-400">{word.source.sentenceEnglish}</p>
          <a href={href(`story/${word.source.storyId}`)} className="mt-1 inline-block text-sm underline">
            <span lang="zh-CN" className="hanzi">{word.source.storyTitle}</span>
          </a>
        </section>
      )}
      <section className="mt-5">
        <label htmlFor="word-note" className="mb-1 block text-xs font-semibold tracking-wide text-stone-600 dark:text-stone-400 uppercase">
          Your note
        </label>
        <textarea
          id="word-note"
          value={note}
          maxLength={2000}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          className="w-full rounded-lg border border-stone-300 bg-transparent p-2 text-sm dark:border-stone-700"
          placeholder="A memory aid, a related word…"
        />
        {noteChanged && (
          <button type="button" className={`${action} mt-2`} onClick={() => void updateNote(word.id, note)}>
            Save note
          </button>
        )}
      </section>
    </BottomSheet>
  );
}

export function VocabularyPage() {
  const { status, data, now } = useLearningData();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  if (status === 'loading') return <Loading />;

  const at = now();
  const counts = {
    all: data.words.length,
    learning: data.words.filter((w) => w.status === 'learning').length,
    due: data.words.filter((w) => isDue(w, at)).length,
    known: data.words.filter((w) => w.status === 'known').length,
  };
  const words = data.words
    .filter((w) => filter === 'all' || (filter === 'due' ? isDue(w, at) : w.status === filter))
    .filter((w) => matchesSearch(w, query))
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  const open = data.words.find((w) => w.id === openId);
  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'learning', label: 'Learning' },
    { id: 'due', label: 'Due' },
    { id: 'known', label: 'Known' },
  ];

  return (
    <>
      <PageTitle subtitle="Words you saved while reading.">Words</PageTitle>
      {data.words.length === 0 ? (
        <EmptyState title="No saved words yet">Tap a word in a story and choose “Save word” to add it here for review.</EmptyState>
      ) : (
        <>
          <div className="mb-4 space-y-3">
            <label className="block">
              <span className="sr-only">Search words</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Chinese, pinyin or English"
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 dark:border-stone-700 dark:bg-stone-900"
              />
            </label>
            <div role="group" aria-label="Filter words" className="flex flex-wrap gap-2">
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className="rounded-full border border-stone-300 px-3 py-1 text-sm aria-pressed:border-accent-600 aria-pressed:bg-accent-600 aria-pressed:text-white dark:border-stone-700"
                >
                  {f.label} ({counts[f.id]})
                </button>
              ))}
            </div>
          </div>
          {counts.due > 0 && (
            <a href={href('review')} className="mb-4 inline-block rounded-lg bg-accent-600 px-4 py-2 font-medium text-white hover:bg-accent-700">
              Review {counts.due} due {counts.due === 1 ? 'word' : 'words'}
            </a>
          )}
          {words.length === 0 ? (
            <EmptyState title="No matching words" />
          ) : (
            <ul className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900">
              {words.map((w) => (
                <li key={w.id}>
                  <button type="button" onClick={() => setOpenId(w.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-stone-50 dark:hover:bg-stone-800/60">
                    <span lang="zh-CN" className="hanzi min-w-16 text-xl">
                      {w.word}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-stone-600 dark:text-stone-400">{w.pinyin}</span>
                      <span className="block truncate">{w.meaning}</span>
                    </span>
                    <StatusLabel word={w} now={at} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <div className="mt-6">
        <LocalDataNote />
      </div>
      {open && <WordDetail key={open.id} word={open} onClose={() => setOpenId(null)} />}
    </>
  );
}
