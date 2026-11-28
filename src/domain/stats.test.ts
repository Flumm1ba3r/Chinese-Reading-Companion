import { describe, expect, it } from 'vitest';
import { activityByDay, currentSuggestion, ratingsSinceTarget, summarise } from './stats';
import { newCard } from '../data/srs';
import { DEFAULT_SETTINGS, type LearningData, type StoryProgress } from '../data/types';

const now = new Date('2026-03-10T12:00:00');
const progress = (id: string, extra: Partial<StoryProgress>): StoryProgress => ({
  storyId: id,
  title: id,
  storyDate: '2026-03-01',
  topic: 'food',
  quizAnswers: [0, 0, 0],
  quizCorrect: 2,
  quizTotal: 3,
  updatedAt: now.toISOString(),
  ...extra,
});

const data = (over: Partial<LearningData> = {}): LearningData => ({
  settings: DEFAULT_SETTINGS,
  progress: [],
  words: [],
  reviewLog: [],
  ...over,
});

describe('stats', () => {
  it('summarises an empty profile', () => {
    const s = summarise(data(), now);
    expect(s).toMatchObject({ storiesCompleted: 0, quizAccuracy: null, wordsDue: 0, suggestedLevel: 3 });
  });

  it('counts completed stories, quiz accuracy and words', () => {
    const d = data({
      progress: [progress('a', { completedAt: '2026-03-09T10:00:00Z' }), progress('b', { completedAt: '2026-03-10T10:00:00Z', quizCorrect: 3 }), progress('c', {})],
      words: [
        { id: 'x', word: 'x', pinyin: '', meaning: '', status: 'learning', card: newCard(new Date('2026-03-01')), addedAt: '', updatedAt: '' },
        { id: 'y', word: 'y', pinyin: '', meaning: '', status: 'known', card: newCard(new Date('2026-03-01')), addedAt: '', updatedAt: '' },
      ],
    });
    const s = summarise(d, now);
    expect(s.storiesCompleted).toBe(2);
    expect(s.quizAccuracy).toBeCloseTo(5 / 6);
    expect(s).toMatchObject({ wordsLearning: 1, wordsKnown: 1, wordsDue: 1 });
  });

  it('bases the suggestion only on ratings since the target level was set', () => {
    const d = data({
      settings: { ...DEFAULT_SETTINGS, targetSetAt: '2026-03-05T00:00:00.000Z' },
      progress: [
        progress('old', { rating: 'very-hard', ratedAt: '2026-03-01T00:00:00.000Z' }),
        progress('new', { rating: 'very-easy', ratedAt: '2026-03-06T00:00:00.000Z' }),
      ],
    });
    expect(ratingsSinceTarget(d).map((r) => r.progress.storyId)).toEqual(['new']);
    expect(currentSuggestion(d)).toBe(3.2);
  });

  it('buckets activity by local day', () => {
    const d = data({
      progress: [progress('a', { completedAt: new Date('2026-03-10T08:00:00').toISOString() })],
      reviewLog: [
        { wordId: 'x', grade: 3, reviewedAt: new Date('2026-03-10T09:00:00').toISOString(), state: 0, scheduledDays: 0 },
        { wordId: 'x', grade: 3, reviewedAt: new Date('2026-03-08T09:00:00').toISOString(), state: 2, scheduledDays: 2 },
        { wordId: 'x', grade: 3, reviewedAt: new Date('2026-01-01T09:00:00').toISOString(), state: 2, scheduledDays: 2 },
      ],
    });
    const days = activityByDay(d, now, 7);
    expect(days).toHaveLength(7);
    expect(days.at(-1)).toEqual({ date: '2026-03-10', stories: 1, reviews: 1 });
    expect(days.find((x) => x.date === '2026-03-08')?.reviews).toBe(1);
    expect(days.reduce((n, x) => n + x.reviews, 0)).toBe(2);
  });
});
