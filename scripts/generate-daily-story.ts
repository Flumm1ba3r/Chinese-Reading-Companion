/**
 * Generates, validates and publishes the story for one date.
 *
 *   npm run generate -- [--date YYYY-MM-DD] [--topic <id>] [--regenerate] [--dry-run --out <file>]
 *
 * Needs ANTHROPIC_API_KEY in the environment (GitHub Actions secret). Optional CLAUDE_MODEL picks the model.
 * Exits 0 without changes when the date already has a story, unless --regenerate is given.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { TOPIC_IDS, type TopicId } from '../src/schemas/topics';
import { PathsFileSchema } from '../src/schemas/story.schema';
import { anthropicModel, DEFAULT_MODEL, type StoryModel } from './lib/anthropic';
import { assembleStory } from './lib/assemble';
import { loadConfig, todayIn } from './lib/config';
import { buildManifest, CONTENT_DIR, loadStories, readJson, STORIES_DIR, writeJson } from './lib/content';
import { writeCharacterDictionary } from './lib/character-dictionary';
import { planStory } from './lib/plan';
import { SYSTEM_PROMPT, userPrompt } from './lib/prompt';

export const MAX_ATTEMPTS = 3;

export interface GenerateOptions {
  date?: string;
  topic?: TopicId;
  regenerate?: boolean;
  dryRunOut?: string;
  model: StoryModel;
  now?: Date;
  contentDir?: string;
}

export type GenerateOutcome = { status: 'skipped'; reason: string } | { status: 'written'; file: string; id: string } | { status: 'failed'; reason: string };

function isRealDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(date);
}

export async function generate(options: GenerateOptions): Promise<GenerateOutcome> {
  const contentDir = options.contentDir ?? CONTENT_DIR;
  const storiesDir = options.contentDir ? path.join(contentDir, 'stories') : STORIES_DIR;
  const config = await loadConfig();
  const now = options.now ?? new Date();
  const date = options.date ?? todayIn(config.timeZone, now);
  if (!isRealDate(date)) return { status: 'failed', reason: `invalid date "${date}"` };

  const loaded = await loadStories(storiesDir);
  const broken = loaded.filter((l) => !l.story);
  if (broken.length > 0) return { status: 'failed', reason: `existing story files are invalid: ${broken.map((b) => b.file).join(', ')}` };
  const generated = loaded.flatMap((l) => (l.story && !l.story.isFixture ? [l.story] : []));
  const sameDate = generated.filter((s) => s.date === date);
  if (sameDate.length > 0 && !options.regenerate) {
    return { status: 'skipped', reason: `a story for ${date} already exists (${sameDate.map((s) => s.id).join(', ')})` };
  }

  const paths = PathsFileSchema.parse(await readJson(path.join(contentDir, 'paths.json'))).paths;
  const plan = planStory({ date, config, existing: generated.filter((s) => s.date !== date), paths, topicOverride: options.topic });
  console.log(`Planning ${date}: topic ${plan.topic}, level ${plan.targetLevel}${plan.path ? `, path ${plan.path.id} step ${plan.path.step}` : ''}`);

  let problems: string[] = [];
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    console.log(`Attempt ${attempt} of ${MAX_ATTEMPTS}`);
    const result = await options.model(SYSTEM_PROMPT, userPrompt(plan, problems));
    if (!result.ok) {
      console.log(`  failed: ${result.problem}`);
      if (!result.retryable) return { status: 'failed', reason: result.problem };
      problems = [];
      continue;
    }
    const assembled = assembleStory(result.story, plan, { model: result.model, generatedAt: new Date().toISOString() });
    for (const w of assembled.warnings) console.log(`  warning: ${w}`);
    if (!assembled.story) {
      for (const e of assembled.errors) console.log(`  error: ${e}`);
      problems = assembled.errors.slice(0, 15);
      continue;
    }

    const story = assembled.story;
    if (options.dryRunOut) {
      await mkdir(path.dirname(options.dryRunOut), { recursive: true });
      await writeFile(options.dryRunOut, JSON.stringify(story, null, 2) + '\n');
      console.log(`Dry run: wrote ${options.dryRunOut}; published content was not changed.`);
      return { status: 'written', file: options.dryRunOut, id: story.id };
    }

    for (const old of sameDate) await rm(path.join(storiesDir, `${old.id}.json`));
    const file = path.join(storiesDir, `${story.id}.json`);
    await writeJson(file, story);
    const all = [...loaded.flatMap((l) => (l.story && !sameDate.includes(l.story) ? [l.story] : [])), story];
    await writeJson(path.join(contentDir, 'manifest.json'), buildManifest(all));
    // Make sure every character of the new story can be looked up in the app.
    await writeCharacterDictionary(all, path.join(contentDir, 'characters.json'));
    console.log(`Published ${story.id}: ${story.title} (${story.titleEnglish})`);
    return { status: 'written', file, id: story.id };
  }
  return { status: 'failed', reason: `no valid story after ${MAX_ATTEMPTS} attempts` };
}

async function main() {
  const { values } = parseArgs({
    options: {
      date: { type: 'string' },
      topic: { type: 'string' },
      regenerate: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      out: { type: 'string' },
    },
  });
  const date = values.date?.trim() || undefined;
  const topic = values.topic?.trim() || undefined;
  if (topic && !(TOPIC_IDS as readonly string[]).includes(topic)) {
    console.error(`Unknown topic "${topic}". Use one of: ${TOPIC_IDS.join(', ')}`);
    process.exit(1);
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('ANTHROPIC_API_KEY is not set. Add it as a GitHub Actions secret (Settings → Secrets and variables → Actions).');
    process.exit(1);
  }
  const modelId = process.env.CLAUDE_MODEL?.trim() || DEFAULT_MODEL;
  const outcome = await generate({
    date,
    topic: topic as TopicId | undefined,
    regenerate: values.regenerate,
    dryRunOut: values['dry-run'] ? (values.out ?? 'generated/dry-run-story.json') : undefined,
    model: anthropicModel(modelId),
  });
  if (outcome.status === 'skipped') console.log(`Nothing to do: ${outcome.reason}`);
  if (outcome.status === 'failed') {
    console.error(`Generation failed: ${outcome.reason}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
