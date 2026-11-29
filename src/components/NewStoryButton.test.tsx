import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { clearContentCache } from '../content/hooks';
import { nextStory } from '../content/api';
import { contentFetch, manifest, readContent } from '../test/fixtures';
import type { ManifestEntry } from '../schemas/story.schema';
import { POLL_MS } from './NewStoryButton';

const generated = (id: string, generatedAt: string): ManifestEntry => ({
  ...manifest().stories[0]!,
  id,
  file: `stories/${id}.json`,
  title: `故事${id.slice(-1)}`,
  titleEnglish: `Story ${id.slice(-1)}`,
  isFixture: undefined,
  date: '2026-11-29',
  generatedAt,
});

function withStories(...stories: ManifestEntry[]) {
  const m = manifest();
  return JSON.stringify({ ...m, stories: [...stories, ...m.stories] });
}

beforeEach(() => {
  clearContentCache();
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('nextStory', () => {
  it('suggests the newest unread generated story, else the newest story', () => {
    const m = { ...manifest(), stories: [generated('s-b', '2026-11-29T10:00:00Z'), generated('s-a', '2026-11-29T09:00:00Z'), ...manifest().stories] };
    expect(nextStory(m, new Set())).toMatchObject({ story: { id: 's-b' }, unread: true });
    expect(nextStory(m, new Set(['s-b']))).toMatchObject({ story: { id: 's-a' }, unread: true });
    expect(nextStory(m, new Set(['s-a', 's-b']))).toMatchObject({ story: { id: 's-b' }, unread: false });
  });
});

describe('new story button', () => {
  it('opens the GitHub workflow page and waits for the new story to be published', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let manifestBody = JSON.stringify(manifest());
    vi.stubGlobal('fetch', contentFetch({ 'manifest.json': () => new Response(manifestBody) }));
    window.location.hash = '#/';
    render(<App />);
    const link = await screen.findByRole('link', { name: /Generate a new story/ });
    expect(link).toHaveAttribute('href', 'https://github.com/Flumm1ba3r/Chinese-Reading-Companion/actions/workflows/generate-story.yml');
    expect(link).toHaveAttribute('target', '_blank');

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    link.addEventListener('click', (e) => e.preventDefault()); // jsdom cannot open tabs
    await user.click(link);
    const section = screen.getByRole('region', { name: 'Want another story?' });
    expect(within(section).getByRole('status')).toHaveTextContent('Waiting for your new story');

    manifestBody = withStories(generated('2026-11-29-food', '2026-11-29T12:00:00Z'));
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS + 100));
    expect(await within(section).findByRole('link', { name: '故事d' })).toHaveAttribute('href', '#/story/2026-11-29-food');
    expect(localStorage.getItem('crc.storyRequest')).toBeNull();
  });

  it('lists unread stories so none is missed', async () => {
    const storyFile = readContent('stories/sample-first-sichuan-meal.json');
    const fake = (id: string) => () => new Response(JSON.stringify({ ...(storyFile as object), id, isFixture: undefined }));
    vi.stubGlobal(
      'fetch',
      contentFetch({
        'manifest.json': () => new Response(withStories(generated('s-3', '2026-11-29T12:00:00Z'), generated('s-2', '2026-11-28T12:00:00Z'), generated('s-1', '2026-11-27T12:00:00Z'))),
        'stories/s-3.json': fake('s-3'),
      }),
    );
    window.location.hash = '#/';
    render(<App />);
    expect(await screen.findByText('Next story to read')).toBeInTheDocument();
    const unread = screen.getByRole('region', { name: 'Not read yet (2)' });
    expect(within(unread).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#/story/s-2', '#/story/s-1']);
  });
});
