import type { z } from 'zod';
import {
  CharacterDictionarySchema,
  type CharacterDictionary,
  ManifestSchema,
  PathsFileSchema,
  StorySchema,
  type LearningPath,
  type Manifest,
  type ManifestEntry,
  type Story,
} from '../schemas/story.schema';

export type ContentErrorKind = 'network' | 'not-found' | 'invalid';

export class ContentError extends Error {
  constructor(
    readonly kind: ContentErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'ContentError';
  }
}

export function contentUrl(relative: string, base: string = import.meta.env.BASE_URL): string {
  return `${base.endsWith('/') ? base : `${base}/`}content/${relative}`;
}

async function fetchJson<T>(relative: string, schema: z.ZodType<T>, fetcher: typeof fetch): Promise<T> {
  let response: Response;
  try {
    // no-cache: revalidate with the server so a newly published story shows up without a hard refresh.
    response = await fetcher(contentUrl(relative), { cache: 'no-cache' });
  } catch {
    throw new ContentError('network', 'Could not reach the content server. Check your connection and try again.');
  }
  if (response.status === 404) throw new ContentError('not-found', `${relative} has not been published.`);
  if (!response.ok) throw new ContentError('network', `The server answered ${response.status} for ${relative}.`);

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ContentError('invalid', `${relative} is not valid JSON.`);
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new ContentError(
      'invalid',
      `${relative} does not match the expected format${first ? ` (${first.path.join('.')}: ${first.message})` : ''}.`,
    );
  }
  return parsed.data;
}

export function loadManifest(fetcher: typeof fetch = fetch): Promise<Manifest> {
  return fetchJson('manifest.json', ManifestSchema, fetcher);
}

export async function loadStory(entry: Pick<ManifestEntry, 'file' | 'id'>, fetcher: typeof fetch = fetch): Promise<Story> {
  const story = await fetchJson(entry.file, StorySchema, fetcher);
  if (story.id !== entry.id) throw new ContentError('invalid', `${entry.file} contains story ${story.id}, expected ${entry.id}.`);
  return story;
}

export async function loadPaths(fetcher: typeof fetch = fetch): Promise<LearningPath[]> {
  return (await fetchJson('paths.json', PathsFileSchema, fetcher)).paths;
}

/**
 * Stories to list in the app. The hand-written sample is only listed until the first generated story
 * exists; its file stays published, so links to it (e.g. from saved words) keep working.
 */
export function listedStories(manifest: Manifest): ManifestEntry[] {
  const generated = manifest.stories.filter((s) => !s.isFixture);
  return generated.length > 0 ? generated : manifest.stories;
}

/** The story to feature on Today: the newest generated story, or the newest sample if none exist yet. */
export function latestStory(manifest: Manifest): ManifestEntry | undefined {
  return manifest.stories.find((s) => !s.isFixture) ?? manifest.stories[0];
}

/**
 * The story to suggest next: the newest generated story not yet completed; if all are read, the newest
 * story. Older unread stories are listed separately so none is missed.
 */
export function nextStory(manifest: Manifest, completed: ReadonlySet<string>): { story?: ManifestEntry; unread: boolean } {
  const unread = manifest.stories.find((s) => !s.isFixture && !completed.has(s.id));
  return unread ? { story: unread, unread: true } : { story: latestStory(manifest), unread: false };
}

export function storiesInPath(manifest: Manifest, pathId: string): ManifestEntry[] {
  return listedStories(manifest)
    .filter((s) => s.pathId === pathId)
    .sort((a, b) => (a.pathStep ?? Infinity) - (b.pathStep ?? Infinity) || a.date.localeCompare(b.date));
}

/** CC-CEDICT character dictionary, loaded only when a character without a story entry is opened. */
export function loadCharacterDictionary(fetcher: typeof fetch = fetch): Promise<CharacterDictionary> {
  return fetchJson('characters.json', CharacterDictionarySchema, fetcher);
}
