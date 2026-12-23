import { describe, expect, it } from 'vitest';
import { daysUntil, dueWords, formatDays, formatDue, isDue, MAX_INTERVAL_DAYS, newCard, previewIntervals, Rating, review, type Grade } from './srs';
import type { SavedWord, StoredCard } from './types';

const t0 = new Date(2026, 2, 1, 21, 30); // 1 March, 21:30 local time

function word(id: string, due: string, status: SavedWord['status'] = 'learning'): SavedWord {
  return {
    id,
    word: id,
    pinyin: '',
    meaning: '',
    status,
    card: { ...newCard(t0), due },
    addedAt: t0.toISOString(),
    updatedAt: t0.toISOString(),
  };
}

const withInterval = (days: number): StoredCard => ({ ...newCard(t0), scheduled_days: days, state: 2 });

describe('scheduling', () => {
  it('creates a new card that is due immediately', () => {
    const card = newCard(t0);
    expect(card.due).toBe(t0.toISOString());
    expect(card.reps).toBe(0);
  });

  it('gives a new card 1 day for Hard, Good and Easy, and today for Again', () => {
    expect(previewIntervals(newCard(t0))).toEqual({ 1: 0, 2: 1, 3: 1, 4: 1 });
  });

  it('doubles on Easy, keeps on Good, halves on Hard', () => {
    expect(previewIntervals(withInterval(4))).toEqual({ 1: 0, 2: 2, 3: 4, 4: 8 });
    expect(previewIntervals(withInterval(1))).toEqual({ 1: 0, 2: 1, 3: 1, 4: 2 });
    expect(previewIntervals(withInterval(5))[2]).toBe(2);
  });

  it('grows 1, 2, 4, 8 … with Easy and stops at one year', () => {
    let card = newCard(t0);
    let now = t0;
    const days: number[] = [];
    for (let i = 0; i < 12; i++) {
      card = review(card, Rating.Easy as Grade, now).card;
      days.push(card.scheduled_days);
      now = new Date(card.due);
    }
    expect(days).toEqual([1, 2, 4, 8, 16, 32, 64, 128, 256, MAX_INTERVAL_DAYS, MAX_INTERVAL_DAYS, MAX_INTERVAL_DAYS]);
  });

  it('makes a card due from the start of its day, whatever the time of the review', () => {
    const card = review(withInterval(2), Rating.Good as Grade, t0).card;
    expect(new Date(card.due)).toEqual(new Date(2026, 2, 3, 0, 0));
    expect(daysUntil(t0, new Date(card.due))).toBe(2);
  });

  it('resets on Again: due now, back to 1 day afterwards', () => {
    const lapsed = review(withInterval(16), Rating.Again as Grade, t0);
    expect(lapsed.card.due).toBe(t0.toISOString());
    expect(lapsed.card.scheduled_days).toBe(0);
    expect(lapsed.card.lapses).toBe(1);
    expect(lapsed.log.scheduledDays).toBe(0);
    expect(review(lapsed.card, Rating.Easy as Grade, t0).card.scheduled_days).toBe(1);
  });

  it('carries over cards from the earlier scheduler by their interval', () => {
    const old: StoredCard = { due: t0.toISOString(), stability: 12.3, difficulty: 5.1, scheduled_days: 9, reps: 4, lapses: 0, learning_steps: 0, state: 2 };
    expect(previewIntervals(old)).toEqual({ 1: 0, 2: 4, 3: 9, 4: 18 });
  });

  it('returns only due learning words, most overdue first, up to a limit', () => {
    const words = [
      word('a', '2026-03-01T08:00:00.000Z'),
      word('b', '2026-02-01T08:00:00.000Z'),
      word('c', '2026-04-01T08:00:00.000Z'),
      word('d', '2026-01-01T08:00:00.000Z', 'known'),
    ];
    expect(dueWords(words, t0).map((w) => w.id)).toEqual(['b', 'a']);
    expect(dueWords(words, t0, 1).map((w) => w.id)).toEqual(['b']);
    expect(isDue(words[3]!, t0)).toBe(false);
  });

  it('formats intervals and due dates', () => {
    expect(formatDays(0)).toBe('today');
    expect(formatDays(8)).toBe('8 d');
    expect(formatDays(64)).toBe('2 mo');
    expect(formatDays(365)).toBe('1 y');
    expect(formatDue(t0, new Date(2026, 2, 2, 0, 0))).toBe('tomorrow');
    expect(formatDue(t0, new Date(2026, 2, 9, 0, 0))).toBe('in 8 d');
    expect(formatDue(t0, new Date(2026, 2, 1, 23, 0))).toBe('later today');
  });
});
