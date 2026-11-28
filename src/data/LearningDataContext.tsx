import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LearningStore } from './db';
import { newCard, review, type Grade } from './srs';
import {
  DEFAULT_SETTINGS,
  wordId,
  type Backup,
  type LearningData,
  type SavedWord,
  type Settings,
  type StoryProgress,
  type WordStatus,
} from './types';
import type { Rating } from '../domain/difficulty';

export interface StoryRef {
  id: string;
  title: string;
  date: string;
  topic: string;
}

export type NewWord = Omit<SavedWord, 'id' | 'status' | 'card' | 'addedAt' | 'updatedAt' | 'note'>;

export interface LearningDataApi {
  status: 'loading' | 'ready';
  /** False when IndexedDB could not be opened; data then lasts only until the page is closed. */
  persistent: boolean;
  data: LearningData;
  now: () => Date;
  updateSettings: (changes: Partial<Settings>) => Promise<void>;
  recordQuiz: (story: StoryRef, answers: (number | null)[], correct: number, total: number) => Promise<void>;
  rateStory: (story: StoryRef, rating: Rating) => Promise<void>;
  saveWord: (word: NewWord, status: WordStatus | 'review-now') => Promise<void>;
  setWordStatus: (id: string, status: WordStatus | 'review-now') => Promise<void>;
  updateNote: (id: string, note: string) => Promise<void>;
  removeWord: (id: string) => Promise<void>;
  reviewWord: (id: string, grade: Grade) => Promise<SavedWord | undefined>;
  exportBackup: () => Promise<Backup>;
  importBackup: (backup: Backup) => Promise<void>;
  resetAll: () => Promise<void>;
}

const EMPTY: LearningData = { settings: DEFAULT_SETTINGS, progress: [], words: [], reviewLog: [] };

const Context = createContext<LearningDataApi | null>(null);

export function useLearningData(): LearningDataApi {
  const api = useContext(Context);
  if (!api) throw new Error('useLearningData must be used inside LearningDataProvider');
  return api;
}

/** Ask the browser not to evict this site's data under storage pressure. Best effort, once. */
let persistRequested = false;
function requestPersistentStorage() {
  if (persistRequested) return;
  persistRequested = true;
  void navigator.storage?.persist?.().catch(() => undefined);
}

export function LearningDataProvider({
  children,
  openStore = () => LearningStore.open(),
  now = () => new Date(),
}: {
  children: ReactNode;
  openStore?: () => Promise<LearningStore>;
  now?: () => Date;
}) {
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');
  const [persistent, setPersistent] = useState(true);
  const [data, setData] = useState<LearningData>(EMPTY);
  const store = useRef<LearningStore | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const clock = useRef(now);
  clock.current = now;

  useEffect(() => {
    let cancelled = false;
    let opened: LearningStore | null = null;
    openStore()
      .then(async (s) => {
        opened = s;
        const loaded = await s.loadAll();
        if (cancelled) return;
        store.current = s;
        setData(loaded);
        setStatus('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setPersistent(false);
        setStatus('ready');
      });
    return () => {
      cancelled = true;
      opened?.close();
      store.current = null;
    };
    // Open once per mount; openStore is only read on the first render.
  }, []);

  /** Applies a change to memory first, then writes it through to IndexedDB. */
  const commit = useCallback(async (update: (d: LearningData) => LearningData, write: (s: LearningStore, next: LearningData) => Promise<void>) => {
    const next = update(dataRef.current);
    dataRef.current = next;
    setData(next);
    if (store.current) {
      requestPersistentStorage();
      await write(store.current, next);
    }
    return next;
  }, []);

  const upsertProgress = useCallback(
    (story: StoryRef, change: (p: StoryProgress) => StoryProgress) =>
      commit(
        (d) => {
          const existing = d.progress.find((p) => p.storyId === story.id);
          const base: StoryProgress = existing ?? {
            storyId: story.id,
            title: story.title,
            storyDate: story.date,
            topic: story.topic,
            quizAnswers: [],
            quizCorrect: 0,
            quizTotal: 0,
            updatedAt: clock.current().toISOString(),
          };
          const updated = { ...change(base), updatedAt: clock.current().toISOString() };
          return { ...d, progress: [...d.progress.filter((p) => p.storyId !== story.id), updated] };
        },
        (s, next) => s.saveProgress(next.progress.find((p) => p.storyId === story.id)!),
      ),
    [commit],
  );

  const putWord = useCallback(
    (word: SavedWord) =>
      commit(
        (d) => ({ ...d, words: [...d.words.filter((w) => w.id !== word.id), word] }),
        (s) => s.saveWord(word),
      ),
    [commit],
  );

  const applyStatus = useCallback((word: SavedWord, status: WordStatus | 'review-now', at: Date): SavedWord => {
    if (status === 'review-now') {
      // Keep the learning history but make the card due now.
      return { ...word, status: 'learning', card: { ...word.card, due: at.toISOString() }, updatedAt: at.toISOString() };
    }
    return { ...word, status, updatedAt: at.toISOString() };
  }, []);

  const api = useMemo<LearningDataApi>(
    () => ({
      status,
      persistent,
      data,
      now: () => clock.current(),

      updateSettings: async (changes) => {
        await commit(
          (d) => ({ ...d, settings: { ...d.settings, ...changes } }),
          (s, next) => s.saveSettings(next.settings),
        );
      },

      recordQuiz: async (story, answers, correct, total) => {
        const complete = answers.length > 0 && answers.every((a) => a !== null);
        await upsertProgress(story, (p) => ({
          ...p,
          quizAnswers: answers,
          quizCorrect: correct,
          quizTotal: total,
          ...(complete && !p.completedAt ? { completedAt: clock.current().toISOString() } : {}),
        }));
      },

      rateStory: async (story, rating) => {
        const level = dataRef.current.settings.targetLevel;
        await upsertProgress(story, (p) => ({ ...p, rating, ratedAt: clock.current().toISOString(), levelAtRating: level }));
      },

      saveWord: async (input, status) => {
        const at = clock.current();
        const id = wordId(input.word, input.pinyin);
        const existing = dataRef.current.words.find((w) => w.id === id);
        const base: SavedWord = existing ?? {
          ...input,
          id,
          status: 'learning',
          card: newCard(at),
          addedAt: at.toISOString(),
          updatedAt: at.toISOString(),
        };
        await putWord(applyStatus(base, status, at));
      },

      setWordStatus: async (id, status) => {
        const word = dataRef.current.words.find((w) => w.id === id);
        if (word) await putWord(applyStatus(word, status, clock.current()));
      },

      updateNote: async (id, note) => {
        const word = dataRef.current.words.find((w) => w.id === id);
        if (!word) return;
        const trimmed = note.trim();
        const { note: _old, ...rest } = word;
        await putWord({ ...rest, ...(trimmed ? { note: trimmed.slice(0, 2000) } : {}), updatedAt: clock.current().toISOString() });
      },

      removeWord: async (id) => {
        await commit(
          (d) => ({ ...d, words: d.words.filter((w) => w.id !== id), reviewLog: d.reviewLog.filter((l) => l.wordId !== id) }),
          (s) => s.deleteWord(id),
        );
      },

      reviewWord: async (id, grade) => {
        const word = dataRef.current.words.find((w) => w.id === id);
        if (!word) return undefined;
        const at = clock.current();
        const result = review(word.card, grade, at);
        const updated: SavedWord = { ...word, card: result.card, updatedAt: at.toISOString() };
        const log = { wordId: id, grade, reviewedAt: at.toISOString(), state: result.log.state, scheduledDays: result.log.scheduledDays };
        let saved = log as LearningData['reviewLog'][number];
        if (store.current) {
          requestPersistentStorage();
          saved = await store.current.recordReview(updated, log);
        }
        const next = {
          ...dataRef.current,
          words: [...dataRef.current.words.filter((w) => w.id !== id), updated],
          reviewLog: [...dataRef.current.reviewLog, saved],
        };
        dataRef.current = next;
        setData(next);
        return updated;
      },

      exportBackup: async () =>
        store.current
          ? store.current.exportBackup(clock.current())
          : { app: 'chinese-reading-companion', formatVersion: 1, exportedAt: clock.current().toISOString(), ...dataRef.current },

      importBackup: async (backup) => {
        const { settings, progress, words, reviewLog } = backup;
        if (store.current) {
          await store.current.importBackup(backup);
          const loaded = await store.current.loadAll();
          dataRef.current = loaded;
          setData(loaded);
        } else {
          const next = { settings, progress, words, reviewLog };
          dataRef.current = next;
          setData(next);
        }
      },

      resetAll: async () => {
        if (store.current) await store.current.clearAll();
        dataRef.current = EMPTY;
        setData(EMPTY);
      },
    }),
    [status, persistent, data, commit, upsertProgress, putWord, applyStatus],
  );

  return <Context.Provider value={api}>{children}</Context.Provider>;
}
