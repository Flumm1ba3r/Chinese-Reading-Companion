import { describe, expect, it } from 'vitest';
import { parseHash } from './router';

describe('parseHash', () => {
  it.each([
    ['', { name: 'today' }],
    ['#/', { name: 'today' }],
    ['#/explore', { name: 'explore' }],
    ['#/paths', { name: 'paths' }],
    ['#/paths/travel-in-china', { name: 'path', id: 'travel-in-china' }],
    ['#/story/2026-01-01-food', { name: 'story', id: '2026-01-01-food' }],
    ['#/settings', { name: 'settings' }],
    ['#/story', { name: 'not-found' }],
    ['#/nope', { name: 'not-found' }],
    ['#/explore/extra', { name: 'not-found' }],
  ])('%s', (hash, route) => {
    expect(parseHash(hash)).toEqual(route);
  });
});
