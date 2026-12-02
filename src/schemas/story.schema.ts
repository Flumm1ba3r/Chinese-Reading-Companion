import { z } from 'zod';
import { TOPIC_IDS } from './topics';

/**
 * Story content format, version 1.
 *
 * Design notes:
 * - Sentences are split into tokens (words or punctuation). Joining a sentence's token texts must give
 *   back the sentence exactly; this is checked instead of storing character offsets.
 * - Token pinyin is the dictionary pronunciation, one tone-marked syllable per Han character, separated
 *   by spaces. Tone sandhi is explained in the UI, never written into the stored pinyin.
 * - Anything not reliably known (HSK level, a polyphonic reading) is marked as such, never guessed silently.
 */
export const STORY_SCHEMA_VERSION = 1;

const isoDate = z.iso.date();

export const ExampleSchema = z.object({
  chinese: z.string().min(1),
  pinyin: z.string().min(1),
  english: z.string().min(1),
});
export type Example = z.infer<typeof ExampleSchema>;

export const TokenSchema = z.object({
  text: z.string().min(1),
  /** Dictionary pinyin, one syllable per Han character, space separated. Absent for punctuation. */
  pinyin: z.string().min(1).optional(),
  /** Short English gloss for this word in this sentence. */
  gloss: z.string().min(1).optional(),
  /** Links to an entry in `vocabulary` (by its `word`). */
  vocab: z.string().min(1).optional(),
  /** Set when the reading is ambiguous or could not be verified. */
  pinyinUncertain: z.boolean().optional(),
  pinyinNote: z.string().min(1).optional(),
});
export type Token = z.infer<typeof TokenSchema>;

export const SentenceSchema = z.object({
  chinese: z.string().min(1),
  english: z.string().min(1),
  tokens: z.array(TokenSchema).min(1),
  /** Paragraph break after this sentence. */
  paragraphEnd: z.boolean().optional(),
});
export type Sentence = z.infer<typeof SentenceSchema>;

export const HskSourceSchema = z.enum([
  'list', // matched against an HSK word list
  'estimate', // the generator's (or author's) estimate, not verified against a list
  'none', // not on the HSK list / level unknown
]);

export const VocabularySchema = z.object({
  word: z.string().min(1),
  pinyin: z.string().min(1),
  meaning: z.string().min(1),
  partOfSpeech: z.string().min(1).optional(),
  contextMeaning: z.string().min(1),
  hskLevel: z.int().min(1).max(9).nullable(),
  hskSource: HskSourceSchema,
  /** Relative to previously published stories, not to the learner's own history. */
  introduction: z.enum(['new', 'previous', 'review']),
  example: ExampleSchema,
  /** Set when the pinyin disagrees with the HSK word list; `listPinyin` holds the list's reading(s). */
  pinyinUncertain: z.boolean().optional(),
  listPinyin: z.array(z.string().min(1)).optional(),
  /** What each character contributes to this word. */
  characterBreakdown: z
    .array(z.object({ character: z.string().length(1), meaning: z.string().min(1) }))
    .optional(),
});
export type Vocabulary = z.infer<typeof VocabularySchema>;

export const CharacterSchema = z.object({
  character: z.string().length(1),
  pinyin: z.array(z.string().min(1)).min(1),
  meanings: z.array(z.string().min(1)).min(1),
  commonWords: z.array(
    z.object({ word: z.string().min(1), pinyin: z.string().min(1), meaning: z.string().min(1) }),
  ),
});
export type CharacterEntry = z.infer<typeof CharacterSchema>;

export const GrammarSchema = z.object({
  pattern: z.string().min(1),
  name: z.string().min(1),
  explanation: z.string().min(1),
  usage: z.string().min(1),
  storyExample: ExampleSchema,
  extraExample: ExampleSchema,
});
export type GrammarPoint = z.infer<typeof GrammarSchema>;

export const QuestionSchema = z
  .object({
    question: z.string().min(1),
    questionEnglish: z.string().min(1),
    options: z.array(z.string().min(1)).min(3).max(4),
    correctAnswerIndex: z.int().min(0),
    explanation: z.string().min(1),
  })
  .refine((q) => q.correctAnswerIndex < q.options.length, {
    message: 'correctAnswerIndex must point at an option',
    path: ['correctAnswerIndex'],
  });
export type Question = z.infer<typeof QuestionSchema>;

/** Optional, for when audio is added later. The UI shows no audio controls without it. */
export const AudioSchema = z.object({
  storyUrl: z.string().min(1).optional(),
  sentences: z
    .array(
      z.object({
        sentenceIndex: z.int().min(0),
        url: z.string().min(1).optional(),
        startMs: z.int().min(0).optional(),
        endMs: z.int().min(0).optional(),
      }),
    )
    .optional(),
});

export const StorySchema = z.object({
  schemaVersion: z.literal(STORY_SCHEMA_VERSION),
  id: z.string().regex(/^[a-z0-9-]+$/),
  date: isoDate,
  title: z.string().min(1),
  titlePinyin: z.string().min(1),
  titleEnglish: z.string().min(1),
  topic: z.enum(TOPIC_IDS),
  pathId: z.string().min(1).optional(),
  pathStep: z.int().min(1).optional(),
  /** Level the story was written for, on a 1.0–6.0 scale (e.g. 3.2 = a little above HSK 3). */
  targetLevel: z.number().min(1).max(6),
  estimatedLevel: z.string().min(1),
  estimatedReadingMinutes: z.int().min(1).max(60),
  sentences: z.array(SentenceSchema).min(1),
  englishTranslation: z.string().min(1),
  vocabulary: z.array(VocabularySchema),
  characters: z.array(CharacterSchema),
  grammar: z.array(GrammarSchema).max(2),
  questions: z.array(QuestionSchema).length(3),
  audio: AudioSchema.optional(),
  /** Hand-written development/sample content rather than generated content. */
  isFixture: z.boolean().optional(),
  generationMetadata: z.object({
    source: z.enum(['generated', 'fixture']),
    model: z.string().min(1).optional(),
    promptVersion: z.string().min(1).optional(),
    /** The starting situation the story was asked to use (to avoid repeating it soon). */
    scenario: z.string().min(1).optional(),
    generatedAt: z.iso.datetime(),
    /** Non-fatal issues found by validation (e.g. an unverified reading). */
    warnings: z.array(z.string()).optional(),
  }),
});
export type Story = z.infer<typeof StorySchema>;

export const ManifestEntrySchema = z.object({
  id: z.string().min(1),
  date: isoDate,
  file: z.string().regex(/^stories\/[a-z0-9-]+\.json$/),
  title: z.string().min(1),
  titleEnglish: z.string().min(1),
  topic: z.enum(TOPIC_IDS),
  pathId: z.string().min(1).optional(),
  pathStep: z.int().min(1).optional(),
  targetLevel: z.number().min(1).max(6),
  estimatedLevel: z.string().min(1),
  estimatedReadingMinutes: z.int().min(1),
  characterCount: z.int().min(0),
  isFixture: z.boolean().optional(),
  /** When the story was created; orders several stories of the same date. */
  generatedAt: z.iso.datetime().optional(),
});
export type ManifestEntry = z.infer<typeof ManifestEntrySchema>;

export const ManifestSchema = z.object({
  schemaVersion: z.literal(1),
  updatedAt: z.iso.datetime(),
  stories: z.array(ManifestEntrySchema),
});
export type Manifest = z.infer<typeof ManifestSchema>;

export const LearningPathSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  titleChinese: z.string().min(1),
  description: z.string().min(1),
  topics: z.array(z.enum(TOPIC_IDS)).min(1),
});
export type LearningPath = z.infer<typeof LearningPathSchema>;

export const PathsFileSchema = z.object({
  schemaVersion: z.literal(1),
  paths: z.array(LearningPathSchema),
});

/**
 * Character dictionary (public/content/characters.json), derived from CC-CEDICT. Used to explain any
 * character in a story, including ones the story itself has no entry for.
 */
export const CharacterDictionarySchema = z.object({
  schemaVersion: z.literal(1),
  source: z.string(),
  license: z.string(),
  characters: z.record(
    z.string(),
    z.array(
      z.object({
        pinyin: z.string().min(1),
        meanings: z.array(z.string().min(1)).min(1),
        /** Measure words (classifiers) used with the character as a noun, e.g. 饼 → 张 (zhāng). */
        measureWords: z.array(z.string().min(1)).optional(),
      }),
    ).min(1),
  ),
});
export type CharacterDictionary = z.infer<typeof CharacterDictionarySchema>;
