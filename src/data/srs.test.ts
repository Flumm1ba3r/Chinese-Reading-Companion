import { describe, expect, it } from 'vitest';
import { dueWords, formatInterval, fromStoredCard, isDue, newCard, previewIntervals, Rating, review, toStoredCard } from './srs';
import type { SavedWord } from './types';

const t0 = new Date('2026-03-01T09:00:00Z');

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

describe('FSRS scheduling', () => {
  it('creates a new card that is due immediately', () => {
    const card = newCard(t0);
    expect(card.due).toBe(t0.toISOString());
    expect(card.reps).toBe(0);
    expect(card.state).toBe(0);
  });

  it('round-trips cards through storage format', () => {
    const card = newCard(t0);
    expect(toStoredCard(fromStoredCard(card))).toEqual(card);
  });

  it('schedules Again < Hard < Good < Easy for a new card', () => {
    const p = previewIntervals(newCard(t0), t0);
    const ms = (g: keyof typeof p) => p[g].getTime() - t0.getTime();
    expect(ms(Rating.Again)).toBeLessThan(ms(Rating.Hard));
    expect(ms(Rating.Hard)).toBeLessThan(ms(Rating.Good));
    expect(ms(Rating.Good)).toBeLessThan(ms(Rating.Easy));
  });

  it('grows intervals with repeated Good answers and shrinks after a lapse', () => {
    let card = newCard(t0);
    let now = t0;
    const intervals: number[] = [];
    for (let i = 0; i < 5; i++) {
      card = review(card, Rating.Good, now).card;
      const next = new Date(card.due);
      intervals.push(next.getTime() - now.getTime());
      now = next;
    }
    expect(intervals.at(-1)!).toBeGreaterThan(intervals[2]!);
    expect(card.reps).toBe(5);
    const lapse = review(card, Rating.Again, now).card;
    expect(lapse.lapses).toBe(1);
    expect(new Date(lapse.due).getTime() - now.getTime()).toBeLessThan(intervals.at(-1)!);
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

  it('formats intervals for the answer buttons', () => {
    const at = (ms: number) => new Date(t0.getTime() + ms);
    expect(formatInterval(t0, at(60_000))).toBe('1 min');
    expect(formatInterval(t0, at(3 * 3600_000))).toBe('3 h');
    expect(formatInterval(t0, at(4 * 86400_000))).toBe('4 d');
    expect(formatInterval(t0, at(90 * 86400_000))).toBe('3 mo');
  });
});
