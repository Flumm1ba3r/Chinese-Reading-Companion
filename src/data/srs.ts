import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs';
import type { SavedWord, StoredCard } from './types';

/**
 * Spaced repetition uses FSRS (Free Spaced Repetition Scheduler) through the `ts-fsrs` library with its
 * default parameters (90% target retention). Interval fuzzing is on, so cards learned together spread out.
 */
const scheduler = fsrs(generatorParameters({ enable_fuzz: true }));

export const GRADES = [
  { grade: Rating.Again as Grade, label: 'Again', key: '1' },
  { grade: Rating.Hard as Grade, label: 'Hard', key: '2' },
  { grade: Rating.Good as Grade, label: 'Good', key: '3' },
  { grade: Rating.Easy as Grade, label: 'Easy', key: '4' },
] as const;

export function toStoredCard(card: Card): StoredCard {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learning_steps: card.learning_steps,
    state: card.state,
    ...(card.last_review ? { last_review: card.last_review.toISOString() } : {}),
  };
}

export function fromStoredCard(card: StoredCard): Card {
  return {
    ...card,
    due: new Date(card.due),
    last_review: card.last_review ? new Date(card.last_review) : undefined,
  } as Card;
}

export function newCard(now: Date): StoredCard {
  return toStoredCard(createEmptyCard(now));
}

/** The result of answering a card with a grade. */
export function review(card: StoredCard, grade: Grade, now: Date) {
  const result = scheduler.next(fromStoredCard(card), now, grade);
  return {
    card: toStoredCard(result.card),
    log: { grade, state: result.log.state, scheduledDays: result.card.scheduled_days },
  };
}

/** When each grade would schedule the card next, for showing on the answer buttons. */
export function previewIntervals(card: StoredCard, now: Date): Record<Grade, Date> {
  const options = scheduler.repeat(fromStoredCard(card), now);
  return {
    [Rating.Again]: options[Rating.Again].card.due,
    [Rating.Hard]: options[Rating.Hard].card.due,
    [Rating.Good]: options[Rating.Good].card.due,
    [Rating.Easy]: options[Rating.Easy].card.due,
  } as Record<Grade, Date>;
}

export function formatInterval(from: Date, to: Date): string {
  const minutes = Math.max(1, Math.round((to.getTime() - from.getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 31) return `${days} d`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} mo`;
  return `${(days / 365).toFixed(1)} y`;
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

/** Cards answered "Again" or still in learning steps come back within the same session if due this soon. */
export const SAME_SESSION_MS = 20 * 60 * 1000;

export { Rating };
export type { Grade };
