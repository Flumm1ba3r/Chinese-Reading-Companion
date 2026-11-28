import axe from 'axe-core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { clearContentCache } from '../content/hooks';
import { contentFetch } from './fixtures';

/** Structural accessibility checks. Colour contrast needs a real browser and is checked there (see README). */
async function violations() {
  const result = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    resultTypes: ['violations'],
  });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

beforeEach(() => {
  clearContentCache();
  vi.stubGlobal('fetch', contentFetch());
});
afterEach(() => vi.unstubAllGlobals());

describe('accessibility', () => {
  it.each([
    ['#/', 'Start reading'],
    ['#/explore', 'Explore'],
    ['#/paths', 'Learning paths'],
    ['#/vocabulary', 'Words'],
    ['#/review', 'Review'],
    ['#/progress', 'Progress'],
    ['#/settings', 'Settings'],
  ])('%s has no structural violations', async (hash, text) => {
    window.location.hash = hash;
    render(<App />);
    await screen.findAllByText(text);
    expect(await violations()).toEqual([]);
  });

  it('the story page and word panel have no structural violations', async () => {
    window.location.hash = '#/story/sample-first-sichuan-meal';
    render(<App />);
    await screen.findByRole('heading', { level: 1, name: '有一点辣' });
    expect(await violations()).toEqual([]);
    await userEvent.setup().click(screen.getAllByRole('button', { name: '原来, yuán lái' })[0]!);
    expect(await violations()).toEqual([]);
  });
});
