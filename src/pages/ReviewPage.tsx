import { useEffect, useState } from 'react';
import { useLearningData } from '../data/LearningDataContext';
import { dueWords, formatInterval, GRADES, previewIntervals, SAME_SESSION_MS, type Grade } from '../data/srs';
import type { SavedWord } from '../data/types';
import { EmptyState, Loading, PageTitle } from '../components/Status';
import { ExampleBlock } from '../components/story/WordPanel';
import { href } from '../lib/router';

interface Session {
  queue: string[];
  done: number;
  again: number;
}

function ReviewCard({ word, onGrade }: { word: SavedWord; onGrade: (grade: Grade) => void }) {
  const { now } = useLearningData();
  const [revealed, setRevealed] = useState(false);
  const intervals = previewIntervals(word.card, now());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!revealed && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed) {
        const grade = GRADES.find((g) => g.key === e.key);
        if (grade) onGrade(grade.grade);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealed, onGrade]);

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900">
      <p lang="zh-CN" className="hanzi text-center text-6xl">
        {word.word}
      </p>
      {!revealed ? (
        <div className="mt-8 text-center">
          <button type="button" onClick={() => setRevealed(true)} className="rounded-lg bg-accent-600 px-6 py-3 font-medium text-white hover:bg-accent-700">
            Show answer
          </button>
          <p className="mt-2 text-xs text-stone-500">Try to recall the reading and meaning first. Shortcut: Space.</p>
        </div>
      ) : (
        <div className="mt-4">
          <div className="text-center">
            <p className="text-xl text-stone-700 dark:text-stone-300">{word.pinyin}</p>
            <p className="mt-1 text-lg">{word.meaning}</p>
          </div>
          {(word.example || word.source) && (
            <div className="mt-5 space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
              {word.source && (
                <div>
                  <p lang="zh-CN" className="hanzi">
                    {word.source.sentence}
                  </p>
                  <p className="text-sm text-stone-600 dark:text-stone-400">{word.source.sentenceEnglish}</p>
                </div>
              )}
              {word.example && <ExampleBlock example={word.example} />}
            </div>
          )}
          <div role="group" aria-label="How well did you remember?" className="mt-6 grid grid-cols-4 gap-2">
            {GRADES.map((g) => (
              <button
                key={g.grade}
                type="button"
                onClick={() => onGrade(g.grade)}
                className="flex flex-col items-center rounded-lg border border-stone-300 px-1 py-2 hover:border-accent-600 hover:bg-accent-50 dark:border-stone-700 dark:hover:bg-accent-700/20"
              >
                <span className="font-medium">{g.label}</span>
                <span className="text-xs text-stone-500">{formatInterval(now(), intervals[g.grade])}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-center text-xs text-stone-500">Keys 1–4. The time is when you will see this word again.</p>
        </div>
      )}
    </div>
  );
}

export function ReviewPage() {
  const { status, data, now, reviewWord } = useLearningData();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    if (status === 'ready' && session === null) {
      setSession({ queue: dueWords(data.words, now(), data.settings.reviewSessionSize).map((w) => w.id), done: 0, again: 0 });
    }
  }, [status, session, data, now]);

  if (status === 'loading' || session === null) return <Loading />;

  const current = data.words.find((w) => w.id === session.queue[0]);

  const grade = async (g: Grade) => {
    if (!current) return;
    const updated = await reviewWord(current.id, g);
    setSession((s) => {
      if (!s) return s;
      const rest = s.queue.slice(1);
      // Cards still in short learning steps come back at the end of this session.
      const comesBack = updated && updated.status === 'learning' && new Date(updated.card.due).getTime() - now().getTime() <= SAME_SESSION_MS;
      return { queue: comesBack ? [...rest, current.id] : rest, done: s.done + 1, again: s.again + (g === 1 ? 1 : 0) };
    });
  };

  if (!current) {
    const learning = data.words.filter((w) => w.status === 'learning');
    const next = learning.map((w) => w.card.due).sort()[0];
    return (
      <>
        <PageTitle>Review</PageTitle>
        {session.done > 0 ? (
          <div className="rounded-xl bg-emerald-50 p-5 text-emerald-950 dark:bg-emerald-900/30 dark:text-emerald-50">
            <p className="font-semibold">Session complete</p>
            <p className="mt-1 text-sm">
              {session.done} {session.done === 1 ? 'review' : 'reviews'} done
              {session.again > 0 ? `, ${session.again} marked “Again”` : ''}.
            </p>
          </div>
        ) : (
          <EmptyState title={data.words.length === 0 ? 'No words to review yet' : 'Nothing due right now'}>
            {data.words.length === 0 ? (
              <>Save words while reading and they will be scheduled here.</>
            ) : next ? (
              <>Next review in {formatInterval(now(), new Date(next))}.</>
            ) : (
              <>All your words are marked as known.</>
            )}
          </EmptyState>
        )}
        <p className="mt-6 text-sm text-stone-600 dark:text-stone-400">
          Reviews are scheduled with FSRS, a spaced-repetition algorithm that shows each word again shortly before you would be
          likely to forget it. <a href={href('vocabulary')} className="underline">See all words</a>
        </p>
      </>
    );
  }

  const remaining = session.queue.length;
  return (
    <>
      <PageTitle subtitle={`${session.done} done · ${remaining} to go`}>Review</PageTitle>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800" aria-hidden="true">
        <div className="h-full bg-accent-600 transition-all" style={{ width: `${(session.done / (session.done + remaining)) * 100}%` }} />
      </div>
      <ReviewCard key={`${current.id}-${session.done}`} word={current} onGrade={(g) => void grade(g)} />
    </>
  );
}
