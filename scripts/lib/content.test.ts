import { describe, expect, it } from 'vitest';
import { buildManifest, loadStories, pinyinWarnings } from './content';
import { sampleStory } from '../../src/test/fixtures';

describe('content scripts', () => {
  it('builds a deterministic manifest from stories', () => {
    const story = sampleStory();
    const m = buildManifest([story]);
    expect(m.updatedAt).toBe(story.generationMetadata.generatedAt);
    expect(m.stories[0]).toMatchObject({ id: story.id, file: `stories/${story.id}.json`, isFixture: true });
    expect(buildManifest([story])).toEqual(m);
  });

  it('sorts newest first, real stories before samples', () => {
    const a = sampleStory();
    const b = { ...sampleStory(), id: 'real', isFixture: undefined };
    const c = { ...sampleStory(), id: 'older', isFixture: undefined, date: '2026-01-01' };
    expect(buildManifest([c, a, b]).stories.map((s) => s.id)).toEqual(['real', a.id, 'older']);
  });

  it('loads every published story without errors', async () => {
    const loaded = await loadStories();
    for (const l of loaded) expect(l.issues.filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('reports a reading that disagrees with pinyin-pro', () => {
    const story = sampleStory();
    const token = story.sentences[0]!.tokens.find((t) => t.text === '北京')!;
    token.pinyin = 'Nán jīng';
    expect(pinyinWarnings(story).some((w) => w.includes('"北京"'))).toBe(true);
    expect(pinyinWarnings(sampleStory())).toEqual([]);
  });
});
