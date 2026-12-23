import { z } from 'zod';
import { RATINGS } from '../domain/difficulty';

/**
 * Personal learning data. It is stored only in this browser (IndexedDB) and in backup files the
 * learner exports; it is never sent anywhere or committed to the repository.
 */
export const DATA_FORMAT_VERSION = 1;

const isoDateTime = z.iso.datetime();

export const SettingsSchema = z.object({
  /** The learner's chosen level on the 1.0–6.0 scale. */
  targetLevel: z.number().min(1).max(6),
  /** When the target level was last set; only ratings after this inform the suggested level. */
  targetSetAt: isoDateTime,
  adaptationEnabled: z.boolean(),
  /** Maximum cards per review session. */
  reviewSessionSize: z.int().min(5).max(200),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  targetLevel: 3,
  targetSetAt: '1970-01-01T00:00:00.000Z',
  adaptationEnabled: true,
  reviewSessionSize: 30,
};

export const StoryProgressSchema = z.object({
  storyId: z.string().min(1),
  title: z.string(),
  storyDate: z.iso.date(),
  topic: z.string(),
  quizAnswers: z.array(z.int().min(0).nullable()),
  quizCorrect: z.int().min(0),
  quizTotal: z.int().min(0),
  completedAt: isoDateTime.optional(),
  rating: z.enum(RATINGS).optional(),
  ratedAt: isoDateTime.optional(),
  /** Target level at the time of rating, for context in the progress screen. */
  levelAtRating: z.number().optional(),
  updatedAt: isoDateTime,
});
export type StoryProgress = z.infer<typeof StoryProgressSchema>;

/** Review card state, with dates as ISO strings so it survives JSON export. `scheduled_days` is the interval; stability, difficulty and learning_steps are kept from the earlier FSRS scheduler for backup compatibility. */
export const StoredCardSchema = z.object({
  due: isoDateTime,
  stability: z.number(),
  difficulty: z.number(),
  scheduled_days: z.number(),
  reps: z.int(),
  lapses: z.int(),
  learning_steps: z.int(),
  state: z.int().min(0).max(3),
  last_review: isoDateTime.optional(),
});
export type StoredCard = z.infer<typeof StoredCardSchema>;

export const WORD_STATUSES = ['learning', 'known'] as const;
export type WordStatus = (typeof WORD_STATUSES)[number];

export const SavedWordSchema = z.object({
  /** `${word}|${pinyin}`, so words with different readings are separate entries. */
  id: z.string().min(1),
  word: z.string().min(1),
  pinyin: z.string(),
  meaning: z.string(),
  partOfSpeech: z.string().optional(),
  hskLabel: z.string().optional(),
  example: z.object({ chinese: z.string(), pinyin: z.string(), english: z.string() }).optional(),
  /** Where the learner met the word. */
  source: z.object({ storyId: z.string(), storyTitle: z.string(), sentence: z.string(), sentenceEnglish: z.string() }).optional(),
  note: z.string().max(2000).optional(),
  status: z.enum(WORD_STATUSES),
  card: StoredCardSchema,
  addedAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type SavedWord = z.infer<typeof SavedWordSchema>;

export const ReviewLogSchema = z.object({
  id: z.int().optional(),
  wordId: z.string().min(1),
  /** Grade: 1 Again, 2 Hard, 3 Good, 4 Easy. */
  grade: z.int().min(1).max(4),
  reviewedAt: isoDateTime,
  /** Card state before the review (0 new, 1 learning, 2 review, 3 relearning). */
  state: z.int().min(0).max(3),
  scheduledDays: z.number(),
});
export type ReviewLog = z.infer<typeof ReviewLogSchema>;

export const BackupSchema = z.object({
  app: z.literal('chinese-reading-companion'),
  formatVersion: z.literal(DATA_FORMAT_VERSION),
  exportedAt: isoDateTime,
  settings: SettingsSchema,
  progress: z.array(StoryProgressSchema),
  words: z.array(SavedWordSchema),
  reviewLog: z.array(ReviewLogSchema),
});
export type Backup = z.infer<typeof BackupSchema>;

export interface LearningData {
  settings: Settings;
  progress: StoryProgress[];
  words: SavedWord[];
  reviewLog: ReviewLog[];
}

export function wordId(word: string, pinyin: string): string {
  return `${word}|${pinyin}`;
}
