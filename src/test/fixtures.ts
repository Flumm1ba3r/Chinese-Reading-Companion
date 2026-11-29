import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Manifest, Story } from '../schemas/story.schema';

const content = path.resolve(import.meta.dirname, '../../public/content');

export function readContent<T = unknown>(relative: string): T {
  return JSON.parse(readFileSync(path.join(content, relative), 'utf8')) as T;
}

export const sampleStory = (): Story => readContent<Story>('stories/sample-first-sichuan-meal.json');
/**
 * The published manifest restricted to the hand-written sample, so tests do not change when real stories
 * are generated and committed.
 */
export const manifest = (): Manifest => {
  const published = readContent<Manifest>('manifest.json');
  return { ...published, stories: published.stories.filter((s) => s.isFixture) };
};

/** A fetch stand-in serving files from public/content, with optional overrides per file. */
export function contentFetch(overrides: Record<string, () => Response | Promise<Response>> = {}): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    const relative = url.slice(url.indexOf('/content/') + '/content/'.length);
    const override = overrides[relative];
    if (override) return override();
    if (relative === 'manifest.json') return new Response(JSON.stringify(manifest()), { status: 200 });
    try {
      return new Response(readFileSync(path.join(content, relative), 'utf8'), { status: 200 });
    } catch {
      return new Response('not found', { status: 404 });
    }
  }) as typeof fetch;
}
