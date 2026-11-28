import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Manifest, Story } from '../schemas/story.schema';

const content = path.resolve(import.meta.dirname, '../../public/content');

export function readContent<T = unknown>(relative: string): T {
  return JSON.parse(readFileSync(path.join(content, relative), 'utf8')) as T;
}

export const sampleStory = (): Story => readContent<Story>('stories/sample-first-sichuan-meal.json');
export const manifest = (): Manifest => readContent<Manifest>('manifest.json');

/** A fetch stand-in serving files from public/content, with optional overrides per file. */
export function contentFetch(overrides: Record<string, () => Response | Promise<Response>> = {}): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    const relative = url.slice(url.indexOf('/content/') + '/content/'.length);
    const override = overrides[relative];
    if (override) return override();
    try {
      return new Response(readFileSync(path.join(content, relative), 'utf8'), { status: 200 });
    } catch {
      return new Response('not found', { status: 404 });
    }
  }) as typeof fetch;
}
