/**
 * Difficulty feedback and level adaptation.
 *
 * The learner chooses a target level. Ratings nudge a *suggested* level up or down in small steps; the
 * learner decides whether to adopt it. Nothing changes the target level silently.
 */
export const RATINGS = ['very-easy', 'easy', 'normal', 'hard', 'very-hard'] as const;
export type Rating = (typeof RATINGS)[number];

export const RATING_LABELS: Record<Rating, string> = {
  'very-easy': 'Very easy',
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
  'very-hard': 'Very hard',
};

/** Level change per rating, on the 1.0–6.0 scale (1.0 = one HSK level). */
export const RATING_STEP: Record<Rating, number> = {
  'very-easy': 0.2,
  easy: 0.1,
  normal: 0,
  hard: -0.1,
  'very-hard': -0.3,
};

export const LEVEL_MIN = 1;
export const LEVEL_MAX = 6;
/** The suggestion never moves more than this far from the target level, to avoid big jumps. */
export const MAX_DRIFT = 0.5;
/** Only the most recent ratings count, so old feedback stops mattering as the learner improves. */
export const RECENT_RATINGS = 5;

export function roundLevel(level: number): number {
  return Math.round(Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, level)) * 10) / 10;
}

/** Suggested level from the target level and ratings (oldest first) since the target was last set. */
export function suggestedLevel(targetLevel: number, ratings: readonly Rating[]): number {
  const recent = ratings.slice(-RECENT_RATINGS);
  const drift = recent.reduce((sum, r) => sum + RATING_STEP[r], 0);
  return roundLevel(targetLevel + Math.max(-MAX_DRIFT, Math.min(MAX_DRIFT, drift)));
}

export function formatLevel(level: number): string {
  const rounded = roundLevel(level);
  const whole = Math.floor(rounded);
  const part = Math.round((rounded - whole) * 10);
  if (part === 0) return `HSK ${whole}`;
  return part <= 5 ? `HSK ${whole}+ (${rounded.toFixed(1)})` : `HSK ${whole + 1}− (${rounded.toFixed(1)})`;
}

export function explainSuggestion(targetLevel: number, suggested: number): string {
  const diff = roundLevel(suggested) - roundLevel(targetLevel);
  if (Math.abs(diff) < 0.05) return 'Your recent ratings match your current level.';
  return diff > 0
    ? 'Recent stories felt easy, so slightly harder stories are suggested.'
    : 'Recent stories felt hard, so slightly easier stories are suggested.';
}
