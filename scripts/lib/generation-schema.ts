import { z } from 'zod';

/**
 * The shape the model is asked to produce (sent as a structured-output JSON schema). It is deliberately
 * simpler than the published story format: no ids, dates, HSK levels or metadata, which the script adds or
 * checks itself, and nullable fields instead of optional ones. Length rules are checked after generation.
 */
const Example = z.strictObject({
  chinese: z.string(),
  pinyin: z.string(),
  english: z.string(),
});

export const GeneratedStorySchema = z.strictObject({
  title: z.string().describe('Short Chinese title'),
  titlePinyin: z.string(),
  titleEnglish: z.string(),
  estimatedLevel: z.string().describe('e.g. "HSK 3"'),
  estimatedReadingMinutes: z.int(),
  sentences: z.array(
    z.strictObject({
      chinese: z.string().describe('One sentence, exactly as it appears in the story, including punctuation'),
      english: z.string().describe('Natural English translation of this sentence'),
      paragraphEnd: z.boolean().describe('True if a paragraph ends after this sentence'),
      tokens: z
        .array(
          z.strictObject({
            text: z.string().describe('A word or a single punctuation mark; tokens joined must equal the sentence'),
            pinyin: z.string().describe('Dictionary pinyin with tone marks, one syllable per character, space separated; empty for punctuation'),
            gloss: z.string().nullable().describe('Short English meaning in this sentence; null for punctuation'),
            vocab: z.string().nullable().describe('The vocabulary entry word this token belongs to, or null'),
            pinyinNote: z.string().nullable().describe('Note on spoken tone changes or neutral tone, or null'),
          }),
        )
        .describe('Word segmentation of the sentence'),
    }),
  ),
  vocabulary: z.array(
    z.strictObject({
      word: z.string(),
      pinyin: z.string(),
      meaning: z.string(),
      partOfSpeech: z.string().nullable(),
      contextMeaning: z.string().describe('What the word means in this story, in English'),
      example: Example.describe('A new short example sentence, not from the story'),
      characterBreakdown: z.array(z.strictObject({ character: z.string(), meaning: z.string() })),
    }),
  ),
  characters: z.array(
    z.strictObject({
      character: z.string(),
      pinyin: z.array(z.string()),
      meanings: z.array(z.string()),
      commonWords: z.array(z.strictObject({ word: z.string(), pinyin: z.string(), meaning: z.string() })),
    }),
  ),
  grammar: z.array(
    z.strictObject({
      pattern: z.string(),
      name: z.string(),
      explanation: z.string(),
      usage: z.string(),
      storyExample: Example.describe('Quoted exactly from the story'),
      extraExample: Example,
    }),
  ),
  questions: z.array(
    z.strictObject({
      question: z.string().describe('In simple Chinese'),
      questionEnglish: z.string(),
      options: z.array(z.string()),
      correctAnswerIndex: z.int(),
      explanation: z.string().describe('In English, citing the story'),
    }),
  ),
});
export type GeneratedStory = z.infer<typeof GeneratedStorySchema>;
