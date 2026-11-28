import type { LearningData, StoryProgress } from '../data/types';
import { isDue } from '../data/srs';
import { suggestedLevel, type Rating } from './difficulty';

export interface DayActivity {
  date: string; // YYYY-MM-DD, local time
  stories: number;
  reviews: number;
}

export function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Ratings given since the target level was last set, oldest first. */
export function ratingsSinceTarget(data: LearningData): { rating: Rating; progress: StoryProgress }[] {
  return data.progress
    .filter((p): p is StoryProgress & { rating: Rating; ratedAt: string } => !!p.rating && !!p.ratedAt && p.ratedAt > data.settings.targetSetAt)
    .sort((a, b) => a.ratedAt.localeCompare(b.ratedAt))
    .map((p) => ({ rating: p.rating, progress: p }));
}

export function currentSuggestion(data: LearningData): number {
  return suggestedLevel(
    data.settings.targetLevel,
    ratingsSinceTarget(data).map((r) => r.rating),
  );
}

/** Activity for each of the last `days` days, oldest first. */
export function activityByDay(data: LearningData, now: Date, days = 28): DayActivity[] {
  const result: DayActivity[] = [];
  const index = new Map<string, DayActivity>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const entry = { date: localDate(d), stories: 0, reviews: 0 };
    result.push(entry);
    index.set(entry.date, entry);
  }
  for (const p of data.progress) {
    if (p.completedAt) {
      const e = index.get(localDate(new Date(p.completedAt)));
      if (e) e.stories++;
    }
  }
  for (const l of data.reviewLog) {
    const e = index.get(localDate(new Date(l.reviewedAt)));
    if (e) e.reviews++;
  }
  return result;
}

export function summarise(data: LearningData, now: Date) {
  const completed = data.progress.filter((p) => p.completedAt);
  const quizCorrect = completed.reduce((n, p) => n + p.quizCorrect, 0);
  const quizTotal = completed.reduce((n, p) => n + p.quizTotal, 0);
  const recentRatings = data.progress
    .filter((p): p is StoryProgress & { rating: Rating; ratedAt: string } => !!p.rating && !!p.ratedAt)
    .sort((a, b) => b.ratedAt.localeCompare(a.ratedAt))
    .slice(0, 5);
  return {
    storiesCompleted: completed.length,
    quizCorrect,
    quizTotal,
    quizAccuracy: quizTotal > 0 ? quizCorrect / quizTotal : null,
    wordsLearning: data.words.filter((w) => w.status === 'learning').length,
    wordsKnown: data.words.filter((w) => w.status === 'known').length,
    wordsDue: data.words.filter((w) => isDue(w, now)).length,
    reviewsTotal: data.reviewLog.length,
    recentRatings,
    suggestedLevel: currentSuggestion(data),
  };
}
