/**
 * Generates, validates and publishes one new story. Every run adds a story (there is no once-a-day limit),
 * dated today in the configured time zone.
 *
 *   npm run generate -- [--topic <id>] [--level <1-6>] [--dry-run --out <file>]
 *
 * Needs ANTHROPIC_API_KEY in the environment (GitHub Actions secret). Optional CLAUDE_MODEL picks the model.
 */
import { mkdir, writeFile } from 'node:fs/promises';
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
import { levelProblems, levelReport } from './lib/level-check';
import { planStory } from './lib/plan';
import { SYSTEM_PROMPT, userPrompt } from './lib/prompt';

export const MAX_ATTEMPTS = 3;

export interface GenerateOptions {
  /** For tests and local use; the workflow always uses today. */
  date?: string;
  topic?: TopicId;
  /** HSK level for this story only; otherwise targetLevel from config/generation.json. */
  level?: number;
  dryRunOut?: string;
  model: StoryModel;
  now?: Date;
  contentDir?: string;
}

export type GenerateOutcome = { status: 'written'; file: string; id: string } | { status: 'failed'; reason: string };

/** "2026-11-29-food", then "2026-11-29-food-2", "-3" … when several stories share a date and topic. */
export function uniqueId(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

export function isValidLevel(level: number): boolean {
  return Number.isFinite(level) && level >= 1 && level <= 6;
}

function isRealDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(date);
}

export async function generate(options: GenerateOptions): Promise<GenerateOutcome> {
  const contentDir = options.contentDir ?? CONTENT_DIR;
  const storiesDir = options.contentDir ? path.join(contentDir, 'stories') : STORIES_DIR;
  const loadedConfig = await loadConfig();
  if (options.level !== undefined && !isValidLevel(options.level)) return { status: 'failed', reason: `invalid level "${options.level}" (use 1 to 6)` };
  const config = options.level === undefined ? loadedConfig : { ...loadedConfig, targetLevel: options.level };
  const now = options.now ?? new Date();
  const date = options.date ?? todayIn(config.timeZone, now);
  if (!isRealDate(date)) return { status: 'failed', reason: `invalid date "${date}"` };

  const loaded = await loadStories(storiesDir);
  const broken = loaded.filter((l) => !l.story);
  if (broken.length > 0) return { status: 'failed', reason: `existing story files are invalid: ${broken.map((b) => b.file).join(', ')}` };
  const generated = loaded.flatMap((l) => (l.story && !l.story.isFixture ? [l.story] : []));

  const paths = PathsFileSchema.parse(await readJson(path.join(contentDir, 'paths.json'))).paths;
  const plan = planStory({ date, config, existing: generated, paths, topicOverride: options.topic });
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
    // Words above the level: ask for a rewrite, except on the last attempt, where the story is kept with a
    // warning rather than losing it.
    const tooHard = levelProblems(levelReport(story, plan.targetLevel), plan.targetLevel);
    if (tooHard.length > 0) {
      for (const p of tooHard) console.log(`  level: ${p}`);
      if (attempt < MAX_ATTEMPTS) {
        problems = tooHard;
        continue;
      }
      story.generationMetadata.warnings = [...(story.generationMetadata.warnings ?? []), ...tooHard];
    }
    story.id = uniqueId(story.id, new Set(loaded.map((l) => l.file.replace(/\.json$/, ''))));
    if (options.dryRunOut) {
      await mkdir(path.dirname(options.dryRunOut), { recursive: true });
      await writeFile(options.dryRunOut, JSON.stringify(story, null, 2) + '\n');
      console.log(`Dry run: wrote ${options.dryRunOut}; published content was not changed.`);
      return { status: 'written', file: options.dryRunOut, id: story.id };
    }

    const file = path.join(storiesDir, `${story.id}.json`);
    await writeJson(file, story);
    const all = [...loaded.flatMap((l) => (l.story ? [l.story] : [])), story];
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
      level: { type: 'string' },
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
  const levelText = values.level?.trim() || undefined;
  const level = levelText === undefined ? undefined : Number(levelText);
  if (level !== undefined && !isValidLevel(level)) {
    console.error(`Invalid level "${levelText}". Use a number from 1 to 6, e.g. 3 or 3.5.`);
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
    level,
    dryRunOut: values['dry-run'] ? (values.out ?? 'generated/dry-run-story.json') : undefined,
    model: anthropicModel(modelId),
  });
  if (outcome.status === 'failed') {
    console.error(`Generation failed: ${outcome.reason}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
