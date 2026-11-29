import { StorySchema, STORY_SCHEMA_VERSION, type Story, type Token } from '../../src/schemas/story.schema';
import { checkStoryContent, countHan, syllables } from '../../src/schemas/story.checks';
import { cedictEntries } from './cedict';
import type { GeneratedStory } from './generation-schema';
import { lookupHsk } from './hsk';
import { pinyinWarnings } from './content';
import type { StoryPlan } from './plan';
import { PROMPT_VERSION } from './prompt';
import { normaliseYiTones, restoreYi } from './yi-tone';

export interface AssembleResult {
  story?: Story;
  errors: string[];
  warnings: string[];
}

const normalisePinyin = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const squash = (s: string) => s.toLowerCase().replace(/\s+/g, '');

/**
 * Models sometimes write vocabulary pinyin without syllable spaces ("jiějué"). When the same letters appear,
 * correctly spaced, for that word in the story tokens, the HSK list or CC-CEDICT, use that spacing instead
 * of rejecting the whole story.
 */
export function respaceVocabularyPinyin(word: string, pinyin: string, generated: GeneratedStory): string {
  if (syllables(pinyin).length === countHan(word)) return pinyin;
  const candidates = [
    ...generated.sentences.flatMap((s) => s.tokens.filter((t) => t.text === word).map((t) => t.pinyin)),
    ...(lookupHsk(word)?.pinyin ?? []),
    ...cedictEntries(word).map((e) => e.pinyin),
  ];
  const match = candidates.find((c) => syllables(c).length === countHan(word) && squash(c) === squash(pinyin));
  return match ? match.trim().replace(/\s+/g, ' ') : pinyin;
}

/** Turns the model's output into a published story, adding verified data and checking every rule. */
export function assembleStory(
  generated: GeneratedStory,
  plan: StoryPlan,
  meta: { model: string; generatedAt: string },
): AssembleResult {
  const known = new Set(plan.knownVocabulary);
  const warnings: string[] = [];

  const sentences = generated.sentences.map((s) => ({
    chinese: s.chinese,
    english: s.english,
    ...(s.paragraphEnd ? { paragraphEnd: true } : {}),
    tokens: s.tokens.map((t): Token => ({
      text: t.text,
      ...(t.pinyin.trim() ? { pinyin: t.pinyin.trim().replace(/\s+/g, ' ') } : {}),
      ...(t.gloss.trim() ? { gloss: t.gloss.trim() } : {}),
      ...(t.vocab.trim() ? { vocab: t.vocab.trim() } : {}),
      ...(t.pinyinNote.trim() ? { pinyinNote: t.pinyinNote.trim() } : {}),
    })),
  }));
  // The last sentence always ends a paragraph.
  const last = sentences.at(-1);
  if (last) last.paragraphEnd = true;

  const conflicting = new Set<string>();
  const vocabulary = generated.vocabulary.map((generatedEntry) => {
    // Restore the dictionary tone of 一 before comparing with the HSK list, so 一边 "yì biān" is not a conflict.
    const spaced = respaceVocabularyPinyin(generatedEntry.word, generatedEntry.pinyin, generated);
    const v = { ...generatedEntry, pinyin: restoreYi(generatedEntry.word, spaced) };
    const hsk = lookupHsk(v.word);
    // A reading that disagrees with the word list is published as uncertain, with the list's reading shown.
    const conflict = !!hsk && hsk.pinyin.length > 0 && !hsk.pinyin.some((p) => normalisePinyin(p) === normalisePinyin(v.pinyin));
    if (conflict) {
      conflicting.add(v.word);
      warnings.push(`vocabulary "${v.word}": pinyin "${v.pinyin}" differs from the HSK list (${hsk.pinyin.join(' / ')}); marked uncertain`);
    }
    return {
      word: v.word,
      pinyin: v.pinyin,
      meaning: v.meaning,
      ...(v.partOfSpeech.trim() ? { partOfSpeech: v.partOfSpeech.trim() } : {}),
      contextMeaning: v.contextMeaning,
      // HSK levels come from the word list, never from the model.
      hskLevel: hsk?.level ?? null,
      hskSource: hsk?.level ? ('list' as const) : ('none' as const),
      introduction: known.has(v.word) ? ('previous' as const) : ('new' as const),
      example: v.example,
      ...(conflict ? { pinyinUncertain: true, listPinyin: hsk.pinyin } : {}),
      ...(v.characterBreakdown.length > 0 ? { characterBreakdown: v.characterBreakdown } : {}),
    };
  });

  const draft = {
    schemaVersion: STORY_SCHEMA_VERSION,
    id: `${plan.date}-${plan.topic}`,
    date: plan.date,
    title: generated.title,
    titlePinyin: generated.titlePinyin,
    titleEnglish: generated.titleEnglish,
    topic: plan.topic,
    ...(plan.path ? { pathId: plan.path.id, pathStep: plan.path.step } : {}),
    targetLevel: plan.targetLevel,
    estimatedLevel: generated.estimatedLevel,
    estimatedReadingMinutes: Math.min(30, Math.max(5, generated.estimatedReadingMinutes)),
    sentences,
    englishTranslation: generated.sentences
      .map((s, i) => s.english + (i === generated.sentences.length - 1 ? '' : s.paragraphEnd ? '\n\n' : ' '))
      .join('')
      .trim(),
    vocabulary,
    characters: generated.characters,
    grammar: generated.grammar,
    questions: generated.questions,
    generationMetadata: { source: 'generated' as const, model: meta.model, promptVersion: PROMPT_VERSION, scenario: plan.scenario, generatedAt: meta.generatedAt },
  };

  const parsed = StorySchema.safeParse(draft);
  if (!parsed.success) {
    return { errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'story'}: ${i.message}`), warnings };
  }
  const story = parsed.data;
  const yi = normaliseYiTones(story);
  if (yi > 0) warnings.push(`restored the dictionary tone of 一 in ${yi} place(s) and added notes on the spoken tone`);
  const issues = checkStoryContent(story);
  const errors = issues.filter((i) => i.severity === 'error').map((i) => i.message);
  warnings.push(...issues.filter((i) => i.severity === 'warning').map((i) => i.message));

  if (new Set(story.questions.map((q) => q.correctAnswerIndex)).size === 1) {
    warnings.push('all three questions have the answer in the same position');
  }
  if (/[0-9A-Za-z]/.test(story.sentences.map((s) => s.chinese).join(''))) errors.push('story contains digits or Latin letters');

  // Flag readings that disagree with pinyin-pro so the learner sees them as uncertain.
  for (const w of pinyinWarnings(story)) warnings.push(`pinyin ${w}`);
  const uncertain = new Set(
    pinyinWarnings(story)
      .filter((w) => w.startsWith('reading'))
      .map((w) => w.match(/"([^"]+)"/)?.[1])
      .filter(Boolean),
  );
  for (const s of story.sentences) {
    for (const t of s.tokens) {
      if (uncertain.has(t.text) || (t.vocab && t.text === t.vocab && conflicting.has(t.vocab))) t.pinyinUncertain = true;
    }
  }

  if (errors.length > 0) return { errors, warnings };
  story.generationMetadata.warnings = warnings;
  return { story, errors, warnings };
}
