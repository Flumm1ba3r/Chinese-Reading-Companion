import { describe, expect, it } from 'vitest';
import { ContentError, contentUrl, latestStory, listedStories, loadManifest, loadPaths, loadStory, storiesInPath } from './api';
import { contentFetch, manifest } from '../test/fixtures';
import type { ManifestEntry } from '../schemas/story.schema';

const entry = (over: Partial<ManifestEntry>): ManifestEntry => ({
  id: 'x',
  date: '2026-01-01',
  file: 'stories/x.json',
  title: '标题',
  titleEnglish: 'Title',
  topic: 'food',
  targetLevel: 3,
  estimatedLevel: 'HSK 3',
  estimatedReadingMinutes: 10,
  characterCount: 200,
  ...over,
});

async function expectContentError(promise: Promise<unknown>, kind: ContentError['kind']) {
  await expect(promise).rejects.toBeInstanceOf(ContentError);
  await expect(promise).rejects.toMatchObject({ kind });
}

describe('content loading', () => {
  it('builds URLs under the base path', () => {
    expect(contentUrl('manifest.json', '/Chinese-Reading-Companion/')).toBe('/Chinese-Reading-Companion/content/manifest.json');
    expect(contentUrl('manifest.json', '/app')).toBe('/app/content/manifest.json');
  });

  it('loads the manifest, paths and a story', async () => {
    const fetcher = contentFetch();
    const m = await loadManifest(fetcher);
    expect(m.stories.length).toBeGreaterThan(0);
    expect((await loadPaths(fetcher)).length).toBe(5);
    const story = await loadStory(m.stories[0]!, fetcher);
    expect(story.id).toBe(m.stories[0]!.id);
  });

  it('reports a missing manifest as not-found', async () => {
    await expectContentError(loadManifest(contentFetch({ 'manifest.json': () => new Response('', { status: 404 }) })), 'not-found');
  });

  it('reports malformed JSON and schema mismatches as invalid', async () => {
    await expectContentError(loadManifest(contentFetch({ 'manifest.json': () => new Response('{not json') })), 'invalid');
    await expectContentError(loadManifest(contentFetch({ 'manifest.json': () => new Response('{"schemaVersion":1}') })), 'invalid');
  });

  it('reports network failures and server errors as network errors', async () => {
    const offline = (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch;
    await expectContentError(loadManifest(offline), 'network');
    await expectContentError(loadManifest(contentFetch({ 'manifest.json': () => new Response('', { status: 503 }) })), 'network');
  });

  it('rejects a story file whose id does not match the manifest', async () => {
    const m = manifest();
    await expectContentError(loadStory({ ...m.stories[0]!, id: 'other' }, contentFetch()), 'invalid');
  });

  it('features the newest generated story ahead of samples', () => {
    const m = { schemaVersion: 1 as const, updatedAt: '2026-01-02T00:00:00Z', stories: [entry({ id: 'sample', isFixture: true, date: '2026-01-03' }), entry({ id: 'real', date: '2026-01-02' })] };
    expect(latestStory(m)?.id).toBe('real');
    expect(latestStory({ ...m, stories: [m.stories[0]!] })?.id).toBe('sample');
    expect(latestStory({ ...m, stories: [] })).toBeUndefined();
  });

  it('lists the sample only until a generated story exists, also in paths', () => {
    const sample = entry({ id: 'sample', isFixture: true, pathId: 'p', pathStep: 1 });
    const onlySample = { schemaVersion: 1 as const, updatedAt: '2026-01-02T00:00:00Z', stories: [sample] };
    expect(listedStories(onlySample).map((s) => s.id)).toEqual(['sample']);
    expect(storiesInPath(onlySample, 'p').map((s) => s.id)).toEqual(['sample']);
    const both = { ...onlySample, stories: [entry({ id: 'real', pathId: 'p', pathStep: 1 }), sample] };
    expect(listedStories(both).map((s) => s.id)).toEqual(['real']);
    expect(storiesInPath(both, 'p').map((s) => s.id)).toEqual(['real']);
  });

  it('orders path stories by step', () => {
    const m = { schemaVersion: 1 as const, updatedAt: '2026-01-02T00:00:00Z', stories: [entry({ id: 'b', pathId: 'p', pathStep: 2 }), entry({ id: 'c' }), entry({ id: 'a', pathId: 'p', pathStep: 1 })] };
    expect(storiesInPath(m, 'p').map((s) => s.id)).toEqual(['a', 'b']);
  });
});
