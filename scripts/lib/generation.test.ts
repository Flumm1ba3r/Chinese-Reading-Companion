import { cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { sampleStory } from '../../src/test/fixtures';
import type { Story } from '../../src/schemas/story.schema';
import { generate, uniqueId } from '../generate-story';
import type { ModelResult, StoryModel } from './anthropic';
import { assembleStory, respaceVocabularyPinyin } from './assemble';
import type { GeneratedStory } from './generation-schema';
import { lookupHsk } from './hsk';
import { chooseTopic, planStory } from './plan';
import { chooseScenario, SCENARIOS } from './scenarios';
import { levelGuidance, PROMPT_VERSION, userPrompt } from './prompt';

/** The sample story in the shape the model returns. */
function asGenerated(story: Story = sampleStory()): GeneratedStory {
  return {
    title: story.title,
    titlePinyin: story.titlePinyin,
    titleEnglish: story.titleEnglish,
    estimatedLevel: story.estimatedLevel,
    estimatedReadingMinutes: story.estimatedReadingMinutes,
    sentences: story.sentences.map((s) => ({
      chinese: s.chinese,
      english: s.english,
      paragraphEnd: !!s.paragraphEnd,
      tokens: s.tokens.map((t) => ({ text: t.text, pinyin: t.pinyin ?? '', gloss: t.gloss ?? '', vocab: t.vocab ?? '', pinyinNote: t.pinyinNote ?? '' })),
    })),
    vocabulary: story.vocabulary.map((v) => ({
      word: v.word,
      pinyin: v.pinyin,
      meaning: v.meaning,
      partOfSpeech: v.partOfSpeech ?? '',
      contextMeaning: v.contextMeaning,
      example: v.example,
      characterBreakdown: v.characterBreakdown ?? [],
    })),
    characters: story.characters,
    grammar: story.grammar,
    questions: story.questions,
  };
}

const config = { targetLevel: 3, preferredTopics: [], timeZone: 'UTC' };
const paths = [{ id: 'at-the-restaurant', title: 'At the restaurant', titleChinese: '在饭馆', description: 'd', topics: ['food' as const] }];

function published(date: string, topic: Story['topic'], extra: Partial<Story> = {}): Story {
  return { ...sampleStory(), id: `${date}-${topic}`, date, topic, isFixture: undefined, ...extra };
}

async function tempContent() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'crc-content-'));
  await cp(path.resolve(import.meta.dirname, '../../public/content'), dir, { recursive: true });
  // Keep only the hand-written sample, so published stories (with later dates) do not affect the tests.
  const manifestFile = path.join(dir, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestFile, 'utf8')) as { stories: { id: string; file: string }[] };
  for (const s of manifest.stories.filter((s) => !s.id.startsWith('sample-'))) await rm(path.join(dir, s.file));
  manifest.stories = manifest.stories.filter((s) => s.id.startsWith('sample-'));
  await writeFile(manifestFile, JSON.stringify(manifest, null, 2));
  return dir;
}

const fakeModel = (...results: ModelResult[]): StoryModel & { prompts: string[] } => {
  const prompts: string[] = [];
  const fn = (async (_system: string, user: string) => {
    prompts.push(user);
    return results[Math.min(prompts.length - 1, results.length - 1)]!;
  }) as StoryModel & { prompts: string[] };
  fn.prompts = prompts;
  return fn;
};

describe('planning', () => {
  it('numbers ids when a date and topic repeat', () => {
    expect(uniqueId('2026-12-02-food', new Set())).toBe('2026-12-02-food');
    expect(uniqueId('2026-12-02-food', new Set(['2026-12-02-food', '2026-12-02-food-2']))).toBe('2026-12-02-food-3');
  });

  it('avoids recently used topics, whatever the random draw', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      expect(['food', 'travel', 'shopping', 'hobbies']).not.toContain(chooseTopic(['food', 'travel', 'shopping', 'hobbies'], [], () => r));
    }
  });

  it('does not depend on the date, so same-day stories can get different topics', () => {
    const picks = new Set([0, 0.2, 0.4, 0.6, 0.8].map((r) => planStory({ date: '2026-12-02', config, existing: [], paths, random: () => r }).topic));
    expect(picks.size).toBeGreaterThan(1);
  });

  it('respects preferred topics and still rotates within them', () => {
    expect(['food', 'travel']).toContain(chooseTopic([], ['food', 'travel']));
    expect(chooseTopic(['food'], ['food', 'travel'])).toBe('travel');
    expect(chooseTopic(['food'], ['food'])).toBe('food');
  });

  it('picks a situation for the topic and avoids recently used ones', () => {
    expect(SCENARIOS['problem-solving']).toContain(chooseScenario('problem-solving', []));
    const used = SCENARIOS.food.slice(1);
    expect(chooseScenario('food', used, () => 0.5)).toBe(SCENARIOS.food[0]);
    const recent = published('2026-12-01', 'food', { generationMetadata: { ...sampleStory().generationMetadata, scenario: SCENARIOS.food[0] } });
    for (const r of [0, 0.5, 0.99]) {
      expect(planStory({ date: '2026-12-02', config, existing: [recent], paths, topicOverride: 'food', random: () => r }).scenario).not.toBe(SCENARIOS.food[0]);
    }
  });

  it('gives the model the situation and summaries of recent stories', () => {
    const plan = planStory({ date: '2026-12-02', config, existing: [published('2026-12-01', 'food')], paths, topicOverride: 'travel', random: () => 0 });
    const prompt = userPrompt(plan);
    expect(prompt).toContain(`Situation to start from: ${SCENARIOS.travel[0]}`);
    expect(prompt).toContain('Xiao Lin has been working in Beijing');
  });

  it('continues a learning path and lists earlier target words', () => {
    const plan = planStory({
      date: '2026-12-03',
      config,
      existing: [published('2026-12-01', 'food', { pathId: 'at-the-restaurant', pathStep: 1 })],
      paths,
      topicOverride: 'food',
    });
    expect(plan.path).toMatchObject({ id: 'at-the-restaurant', step: 2 });
    expect(plan.path?.previous[0]?.title).toBe('有一点辣');
    expect(plan.knownVocabulary).toContain('紧张');
    expect(userPrompt(plan)).toContain('step 2 of the learning path');
  });

  it('describes difficulty with small nudges around a level', () => {
    expect(levelGuidance(3)).toContain('HSK 1–3');
    expect(levelGuidance(3.2)).toContain('slightly above');
    expect(levelGuidance(2.8)).toContain('slightly below');
  });
});

describe('assembling a generated story', () => {
  const plan = planStory({ date: '2026-12-02', config, existing: [], paths, topicOverride: 'food' });
  const meta = { model: 'test-model', generatedAt: '2026-12-02T06:00:00.000Z' };

  it('produces a valid story with HSK levels from the word list, not the model', () => {
    const { story, errors } = assembleStory(asGenerated(), plan, meta);
    expect(errors).toEqual([]);
    expect(story?.id).toBe('2026-12-02-food');
    const zuihou = story?.vocabulary.find((v) => v.word === '最后');
    expect(zuihou).toMatchObject({ hskLevel: lookupHsk('最后')!.level, hskSource: 'list', introduction: 'new' });
    expect(story?.generationMetadata).toMatchObject({ source: 'generated', model: 'test-model', promptVersion: PROMPT_VERSION, scenario: plan.scenario });
    expect(story?.isFixture).toBeUndefined();
  });

  it('marks words from earlier stories as previously introduced', () => {
    const later = planStory({ date: '2026-12-05', config, existing: [published('2026-12-01', 'food')], paths, topicOverride: 'food' });
    const { story } = assembleStory(asGenerated(), later, meta);
    expect(story?.vocabulary.find((v) => v.word === '紧张')?.introduction).toBe('previous');
  });

  it('rejects broken segmentation, digits and bad answers with readable errors', () => {
    const g = asGenerated();
    g.sentences[0]!.tokens.pop();
    expect(assembleStory(g, plan, meta).errors.join('\n')).toMatch(/do not match the sentence/);

    const digits = asGenerated();
    digits.sentences[0]!.chinese = '小林来北京工作已经3个月了。';
    digits.sentences[0]!.tokens[5] = { text: '3', pinyin: '', gloss: 'three', vocab: '', pinyinNote: '' };
    expect(assembleStory(digits, plan, meta).errors).toContain('story contains digits or Latin letters');

    const answers = asGenerated();
    answers.questions[0]!.correctAnswerIndex = 7;
    expect(assembleStory(answers, plan, meta).errors.join('\n')).toMatch(/correctAnswerIndex/);
  });

  it('publishes vocabulary pinyin that conflicts with the HSK list as uncertain, with the list reading', () => {
    const g = asGenerated();
    g.vocabulary.find((v) => v.word === '菜单')!.pinyin = 'cài dàn';
    const { story, warnings } = assembleStory(g, plan, meta);
    expect(warnings.some((w) => w.includes('"菜单"') && w.includes('marked uncertain'))).toBe(true);
    expect(story?.vocabulary.find((v) => v.word === '菜单')).toMatchObject({ pinyinUncertain: true, listPinyin: ['cài dān'] });
    expect(story?.sentences.flatMap((s) => s.tokens).filter((t) => t.text === '菜单').every((t) => t.pinyinUncertain)).toBe(true);
    expect(assembleStory(asGenerated(), plan, meta).story?.vocabulary.some((v) => v.pinyinUncertain)).toBe(false);
  });

  it('repairs vocabulary pinyin written without syllable spaces instead of rejecting the story', () => {
    const g = asGenerated();
    g.vocabulary.find((v) => v.word === '紧张')!.pinyin = 'jǐnzhāng';
    g.vocabulary.find((v) => v.word === '最后')!.pinyin = 'zuìhòu';
    const { story, errors } = assembleStory(g, plan, meta);
    expect(errors).toEqual([]);
    expect(story?.vocabulary.find((v) => v.word === '紧张')?.pinyin).toBe('jǐn zhāng');
    expect(story?.vocabulary.find((v) => v.word === '最后')?.pinyin).toBe('zuì hòu');
    expect(respaceVocabularyPinyin('紧张', 'jǐnzhàng', g)).toBe('jǐnzhàng'); // different letters: left for the checks
  });

  it('restores 一 in vocabulary before comparing it with the HSK list', () => {
    const g = asGenerated();
    g.vocabulary.find((v) => v.word === '一边')!.pinyin = 'yì biān';
    const { story, warnings } = assembleStory(g, plan, meta);
    expect(story?.vocabulary.find((v) => v.word === '一边')).toMatchObject({ pinyin: 'yī biān' });
    expect(story?.vocabulary.find((v) => v.word === '一边')?.pinyinUncertain).toBeUndefined();
    expect(warnings.some((w) => w.includes('"一边"'))).toBe(false);
  });

  it('marks readings that disagree with pinyin-pro as uncertain', () => {
    const g = asGenerated();
    const token = g.sentences[0]!.tokens.find((t) => t.text === '北京')!;
    token.pinyin = 'Nán jīng';
    const { story, warnings } = assembleStory(g, plan, meta);
    expect(warnings.some((w) => w.includes('"北京"'))).toBe(true);
    expect(story?.sentences[0]!.tokens.find((t) => t.text === '北京')?.pinyinUncertain).toBe(true);
  });
});

describe('generate', () => {
  const ok = { ok: true as const, story: asGenerated(), model: 'test-model' };

  it('writes the story and updates the manifest', async () => {
    const dir = await tempContent();
    const outcome = await generate({ date: '2026-12-02', topic: 'food', model: fakeModel(ok), contentDir: dir });
    expect(outcome).toMatchObject({ status: 'written', id: '2026-12-02-food' });
    const manifest = JSON.parse(await readFile(path.join(dir, 'manifest.json'), 'utf8'));
    expect(manifest.stories[0]).toMatchObject({ id: '2026-12-02-food', file: 'stories/2026-12-02-food.json' });
    expect(manifest.stories.map((s: { id: string }) => s.id)).toContain('sample-first-sichuan-meal');
    const dictionary = JSON.parse(await readFile(path.join(dir, 'characters.json'), 'utf8'));
    expect(dictionary.characters['林'][0].pinyin).toBe('lín');
  });

  it('adds another story on the same day with a unique id, newest first', async () => {
    const dir = await tempContent();
    await generate({ date: '2026-12-02', topic: 'food', model: fakeModel(ok), contentDir: dir });
    const model = fakeModel(ok);
    expect(await generate({ date: '2026-12-02', topic: 'food', model, contentDir: dir })).toMatchObject({ status: 'written', id: '2026-12-02-food-2' });
    expect(model.prompts[0]).toContain('有一点辣'); // the first story of the day is listed as recent
    expect((await readdir(path.join(dir, 'stories'))).filter((f) => f.startsWith('2026-12-02')).sort()).toEqual([
      '2026-12-02-food-2.json',
      '2026-12-02-food.json',
    ]);
    const manifest = JSON.parse(await readFile(path.join(dir, 'manifest.json'), 'utf8'));
    expect(manifest.stories.slice(0, 2).map((s: { id: string }) => s.id)).toEqual(['2026-12-02-food-2', '2026-12-02-food']);
  });

  it('retries with the validation problems, then succeeds', async () => {
    const dir = await tempContent();
    const broken = asGenerated();
    broken.sentences[0]!.tokens.pop();
    const model = fakeModel({ ok: true, story: broken, model: 'm' }, ok);
    expect(await generate({ date: '2026-12-02', topic: 'food', model, contentDir: dir })).toMatchObject({ status: 'written' });
    expect(model.prompts).toHaveLength(2);
    expect(model.prompts[1]).toContain('A previous attempt was rejected');
    expect(model.prompts[1]).toContain('do not match the sentence');
  });

  it('gives up after three invalid attempts and leaves content unchanged', async () => {
    const dir = await tempContent();
    const before = await readFile(path.join(dir, 'manifest.json'), 'utf8');
    const model = fakeModel({ ok: false, problem: 'the output was cut off (max_tokens)', retryable: true });
    expect(await generate({ date: '2026-12-02', model, contentDir: dir })).toMatchObject({ status: 'failed' });
    expect(model.prompts).toHaveLength(3);
    expect(await readFile(path.join(dir, 'manifest.json'), 'utf8')).toBe(before);
  });

  it('stops at once on a rejected API key', async () => {
    const dir = await tempContent();
    const model = fakeModel({ ok: false, problem: 'the API key was rejected', retryable: false });
    expect(await generate({ date: '2026-12-02', model, contentDir: dir })).toMatchObject({ status: 'failed', reason: 'the API key was rejected' });
    expect(model.prompts).toHaveLength(1);
  });

  it('writes a dry run elsewhere without touching published content', async () => {
    const dir = await tempContent();
    const before = await readFile(path.join(dir, 'manifest.json'), 'utf8');
    const out = path.join(dir, '..', `dry-${Date.now()}.json`);
    expect(await generate({ date: '2026-12-02', topic: 'food', dryRunOut: out, model: fakeModel(ok), contentDir: dir })).toMatchObject({ status: 'written', file: out });
    expect(await readFile(path.join(dir, 'manifest.json'), 'utf8')).toBe(before);
    expect(JSON.parse(await readFile(out, 'utf8')).id).toBe('2026-12-02-food');
  });

  it('uses a level chosen for this run instead of the configured one', async () => {
    const model = fakeModel(ok);
    await generate({ date: '2026-12-02', topic: 'food', level: 4.5, dryRunOut: path.join(await tempContent(), '..', `dry-${Date.now()}-l.json`), model, contentDir: await tempContent() });
    expect(model.prompts[0]).toContain('Learner level: about HSK 4.5.');
  });

  it('asks for a rewrite when the title is above the level, and keeps the story on the last attempt', async () => {
    const hard = { ...asGenerated(), title: '龙舟赛' };
    const retry = fakeModel({ ok: true, story: hard, model: 'm' }, ok);
    expect(await generate({ date: '2026-12-02', topic: 'food', model: retry, contentDir: await tempContent() })).toMatchObject({ status: 'written' });
    expect(retry.prompts[1]).toContain('the title uses words above HSK 4: 龙舟');

    const dir = await tempContent();
    const always = fakeModel({ ok: true, story: hard, model: 'm' });
    const outcome = await generate({ date: '2026-12-02', topic: 'food', model: always, contentDir: dir });
    expect(always.prompts).toHaveLength(3);
    expect(outcome).toMatchObject({ status: 'written' });
    const saved = JSON.parse(await readFile((outcome as { file: string }).file, 'utf8'));
    expect(saved.generationMetadata.warnings.some((w: string) => w.includes('龙舟'))).toBe(true);
  });

  it('rejects a level outside 1 to 6', async () => {
    const model = fakeModel(ok);
    expect(await generate({ date: '2026-12-02', level: 7, model, contentDir: await tempContent() })).toMatchObject({ status: 'failed' });
    expect(model.prompts).toHaveLength(0);
  });

  it('rejects an invalid date', async () => {
    expect(await generate({ date: '2026-02-30', model: fakeModel(ok), contentDir: await tempContent() })).toMatchObject({ status: 'failed' });
  });
});
