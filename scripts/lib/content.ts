import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pinyin as toPinyin } from 'pinyin-pro';
import { toneOf } from '../../src/domain/pinyin';
import {
  ManifestSchema,
  PathsFileSchema,
  StorySchema,
  type Manifest,
  type ManifestEntry,
  type Story,
} from '../../src/schemas/story.schema';
import { checkStoryContent, countHan, storyText, type ContentIssue } from '../../src/schemas/story.checks';

export const CONTENT_DIR = path.resolve(import.meta.dirname, '../../public/content');
export const STORIES_DIR = path.join(CONTENT_DIR, 'stories');

export function manifestEntry(story: Story): ManifestEntry {
  return {
    id: story.id,
    date: story.date,
    file: `stories/${story.id}.json`,
    title: story.title,
    titleEnglish: story.titleEnglish,
    topic: story.topic,
    ...(story.pathId ? { pathId: story.pathId } : {}),
    ...(story.pathStep ? { pathStep: story.pathStep } : {}),
    targetLevel: story.targetLevel,
    estimatedLevel: story.estimatedLevel,
    estimatedReadingMinutes: story.estimatedReadingMinutes,
    characterCount: countHan(storyText(story)),
    ...(story.isFixture ? { isFixture: true } : {}),
    generatedAt: story.generationMetadata.generatedAt,
  };
}

/** Newest first (by date, then creation time); fixtures after real stories of the same date. */
export function sortEntries(entries: ManifestEntry[]): ManifestEntry[] {
  return [...entries].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      Number(a.isFixture ?? false) - Number(b.isFixture ?? false) ||
      (b.generatedAt ?? '').localeCompare(a.generatedAt ?? '') ||
      a.id.localeCompare(b.id),
  );
}

export function buildManifest(stories: Story[]): Manifest {
  const updatedAt =
    stories.map((s) => s.generationMetadata.generatedAt).sort().at(-1) ?? '1970-01-01T00:00:00Z';
  return { schemaVersion: 1, updatedAt, stories: sortEntries(stories.map(manifestEntry)) };
}

/**
 * Compares token pinyin with pinyin-pro's reading. Disagreements are reported as warnings, not errors:
 * neither the model nor the library is always right, so a person should look at them.
 */
/**
 * True when the story's pinyin differs from the reference only where the story uses a neutral tone
 * (晚上 wǎn shang vs wǎn shàng). pinyin-pro does not know most neutral tones, so these are not worth a warning.
 */
export function onlyNeutralDifferences(story: string, reference: string): boolean {
  const a = story.toLowerCase().trim().split(/\s+/);
  const b = reference.toLowerCase().trim().split(/\s+/);
  if (a.length !== b.length) return false;
  return a.every((syllable, i) => syllable === b[i] || toneOf(syllable) === 5);
}

export function pinyinWarnings(story: Story): string[] {
  const warnings: string[] = [];
  const normalise = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const toneless = (s: string) => normalise(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const sentence of story.sentences) {
    // Read the whole sentence so pinyin-pro can use context for polyphonic characters (了, 还, 得 …).
    const reference = toPinyin(sentence.chinese, { toneType: 'symbol', type: 'array' });
    let index = 0;
    for (const token of sentence.tokens) {
      const length = [...token.text].length;
      const expected = reference.slice(index, index + length).join(' ');
      index += length;
      if (!token.pinyin || normalise(token.pinyin) === normalise(expected)) continue;
      // Same syllables but a different tone is usually a neutral-tone or sandhi difference.
      const kind = toneless(token.pinyin) === toneless(expected) ? 'tone' : 'reading';
      if (kind === 'tone' && token.pinyinNote) continue; // already explained to the learner
      if (kind === 'tone' && onlyNeutralDifferences(token.pinyin, expected)) continue; // e.g. 晚上 wǎn shang
      warnings.push(`${kind} differs for "${token.text}": story "${token.pinyin}", pinyin-pro "${expected}"`);
    }
  }
  return [...new Set(warnings)];
}

export async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(file, 'utf8')) as unknown;
}

export async function writeJson(file: string, data: unknown): Promise<boolean> {
  const next = JSON.stringify(data, null, 2) + '\n';
  const current = await readFile(file, 'utf8').catch(() => null);
  if (current === next) return false;
  await writeFile(file, next);
  return true;
}

export interface LoadedStory {
  file: string;
  story?: Story;
  issues: ContentIssue[];
}

export async function loadStories(dir = STORIES_DIR): Promise<LoadedStory[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  return Promise.all(
    files.map(async (file) => {
      const parsed = StorySchema.safeParse(await readJson(path.join(dir, file)));
      if (!parsed.success) {
        return {
          file,
          issues: parsed.error.issues.map((i) => ({
            severity: 'error' as const,
            message: `${i.path.join('.') || '(root)'}: ${i.message}`,
          })),
        };
      }
      const issues = checkStoryContent(parsed.data);
      if (`${parsed.data.id}.json` !== file) {
        issues.push({ severity: 'error', message: `file name should be ${parsed.data.id}.json` });
      }
      return { file, story: parsed.data, issues };
    }),
  );
}

export { ManifestSchema, PathsFileSchema };
