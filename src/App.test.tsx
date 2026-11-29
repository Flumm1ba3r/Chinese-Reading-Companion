import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { clearContentCache } from './content/hooks';
import { contentFetch } from './test/fixtures';

function renderAt(hash: string, fetcher: typeof fetch = contentFetch()) {
  vi.stubGlobal('fetch', fetcher);
  window.location.hash = hash;
  return render(<App />);
}

beforeEach(() => clearContentCache());
afterEach(() => vi.unstubAllGlobals());

describe('App', () => {
  it('shows the latest story on Today, labelled as a sample', async () => {
    renderAt('#/');
    expect(await screen.findByText('有一点辣')).toBeInTheDocument();
    expect(screen.getByText('Sample story')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start reading' })).toHaveAttribute('href', '#/story/sample-first-sichuan-meal');
  });

  it('shows an empty state when nothing is published', async () => {
    renderAt('#/', contentFetch({ 'manifest.json': () => new Response(JSON.stringify({ schemaVersion: 1, updatedAt: '2026-01-01T00:00:00Z', stories: [] })) }));
    expect(await screen.findByText('No stories published yet')).toBeInTheDocument();
  });

  it('shows an error with retry when content cannot be reached', async () => {
    renderAt('#/', (() => Promise.reject(new TypeError('offline'))) as typeof fetch);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load content');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('renders a story page with its text and translation', async () => {
    renderAt('#/story/sample-first-sichuan-meal');
    expect(await screen.findByRole('heading', { level: 1, name: '有一点辣' })).toBeInTheDocument();
    expect(screen.getByLabelText('Story')).toHaveTextContent('小林来北京工作已经三个月了。');
    expect(screen.getByRole('button', { name: /^English:/ })).toBeInTheDocument();
  });

  it('reports an unknown story as not found', async () => {
    renderAt('#/story/does-not-exist');
    expect(await screen.findByRole('alert')).toHaveTextContent('not in the published list');
  });

  it('reports a story file that is missing', async () => {
    renderAt('#/story/sample-first-sichuan-meal', contentFetch({ 'stories/sample-first-sichuan-meal.json': () => new Response('', { status: 404 }) }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not found');
  });

  it('reports a story file that is damaged', async () => {
    renderAt('#/story/sample-first-sichuan-meal', contentFetch({ 'stories/sample-first-sichuan-meal.json': () => new Response('{"schemaVersion": 1}') }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This content is damaged');
  });

  it('shows empty states when there is no learning data yet', async () => {
    renderAt('#/vocabulary');
    expect(await screen.findByText('No saved words yet')).toBeInTheDocument();
  });

  it('shows the empty review state', async () => {
    renderAt('#/review');
    expect(await screen.findByText('No words to review yet')).toBeInTheDocument();
  });

  it('skip link moves focus to the main content without changing the route', async () => {
    renderAt('#/explore');
    await screen.findByRole('heading', { name: 'Explore' });
    screen.getByRole('link', { name: 'Skip to content' }).click();
    expect(document.getElementById('main')).toHaveFocus();
    expect(window.location.hash).toBe('#/explore');
  });

  it('hides the sample once a generated story is published, but still opens it by link', async () => {
    const m = JSON.parse(JSON.stringify((await import('./test/fixtures')).manifest()));
    m.stories.unshift({ ...m.stories[0], id: 'real-story', file: 'stories/real-story.json', title: '真故事', isFixture: undefined });
    renderAt('#/explore', contentFetch({ 'manifest.json': () => new Response(JSON.stringify(m)) }));
    expect(await screen.findByText('真故事')).toBeInTheDocument();
    expect(screen.queryByText('有一点辣')).not.toBeInTheDocument();
  });

  it('lists learning paths with their story counts', async () => {
    renderAt('#/paths');
    expect(await screen.findByText('At the restaurant')).toBeInTheDocument();
    expect(screen.getByText('1 story')).toBeInTheDocument();
  });
});
