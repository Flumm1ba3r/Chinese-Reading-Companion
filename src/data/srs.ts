import type { SavedWord, StoredCard } from './types';

/**
 * Spaced repetition with simple, predictable intervals, measured in days:
 * - Easy doubles the interval (1 → 2 → 4 → 8 → 16 days …), up to one year.
 * - Good keeps it.
 * - Hard halves it (at least 1 day).
 * - Again resets it: the word goes to the end of today's review and starts again at 1 day.
 * A new word, or one just reset, gets 1 day for Hard, Good and Easy.
 * A word is due from the start of its day (local time), so the time of day you review does not matter.
 */
export type Grade = 1 | 2 | 3 | 4;

export const Rating = { Again: 1, Hard: 2, Good: 3, Easy: 4 } as const satisfies Record<string, Grade>;

export const GRADES = [
  { grade: Rating.Again as Grade, label: 'Again', key: '1' },
  { grade: Rating.Hard as Grade, label: 'Hard', key: '2' },
  { grade: Rating.Good as Grade, label: 'Good', key: '3' },
  { grade: Rating.Easy as Grade, label: 'Easy', key: '4' },
] as const;

export const MAX_INTERVAL_DAYS = 365;

/** Card states, kept compatible with earlier backups: 0 new, 2 review, 3 relearning. */
const NEW = 0;
const REVIEW = 2;
const RELEARNING = 3;

export function newCard(now: Date): StoredCard {
  return { due: now.toISOString(), stability: 0, difficulty: 0, scheduled_days: 0, reps: 0, lapses: 0, learning_steps: 0, state: NEW };
}

/** The interval in days that a grade gives; 0 means "again today". */
export function nextIntervalDays(card: StoredCard, grade: Grade): number {
  const current = Math.max(0, Math.round(card.scheduled_days));
  switch (grade) {
    case Rating.Again:
      return 0;
    case Rating.Hard:
      return Math.max(1, Math.floor(current / 2));
    case Rating.Good:
      return Math.max(1, current);
    case Rating.Easy:
      return Math.min(MAX_INTERVAL_DAYS, Math.max(1, current * 2));
  }
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** The result of answering a card with a grade. */
export function review(card: StoredCard, grade: Grade, now: Date) {
  const days = nextIntervalDays(card, grade);
  const next: StoredCard = {
    ...card,
    due: (days === 0 ? now : addDays(startOfDay(now), days)).toISOString(),
    scheduled_days: days,
    reps: card.reps + 1,
    lapses: card.lapses + (grade === Rating.Again ? 1 : 0),
    learning_steps: 0,
    state: grade === Rating.Again ? RELEARNING : REVIEW,
    last_review: now.toISOString(),
  };
  return { card: next, log: { grade, state: card.state, scheduledDays: days } };
}

/** The interval in days each grade would give, for showing on the answer buttons. */
export function previewIntervals(card: StoredCard): Record<Grade, number> {
  return {
    1: nextIntervalDays(card, 1),
    2: nextIntervalDays(card, 2),
    3: nextIntervalDays(card, 3),
    4: nextIntervalDays(card, 4),
  };
}

/** "today", "1 d", "16 d", "2 mo", "1 y". */
export function formatDays(days: number): string {
  if (days <= 0) return 'today';
  if (days < 31) return `${days} d`;
  if (days < 365) return `${Math.round(days / 30)} mo`;
  return `${Math.round((days / 365) * 10) / 10} y`;
}

/** Calendar days from now until a due date: 0 for today or overdue. */
export function daysUntil(now: Date, due: Date): number {
  return Math.max(0, Math.round((startOfDay(due).getTime() - startOfDay(now).getTime()) / 86400000));
}

/** "later today", "tomorrow", "in 8 d" for a due date. */
export function formatDue(now: Date, due: Date): string {
  const days = daysUntil(now, due);
  if (days === 0) return 'later today';
  if (days === 1) return 'tomorrow';
  return `in ${formatDays(days)}`;
}

export function isDue(word: SavedWord, now: Date): boolean {
  return word.status === 'learning' && new Date(word.card.due).getTime() <= now.getTime();
}

/** Due words, most overdue first, capped at the session size. */
export function dueWords(words: SavedWord[], now: Date, limit = Infinity): SavedWord[] {
  return words
    .filter((w) => isDue(w, now))
    .sort((a, b) => a.card.due.localeCompare(b.card.due))
    .slice(0, limit);
}

/** Words answered "Again" come back within the same session. */
export const SAME_SESSION_MS = 20 * 60 * 1000;
