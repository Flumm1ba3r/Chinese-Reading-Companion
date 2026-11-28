import { describe, expect, it } from 'vitest';
import { LearningStore, parseBackup } from './db';
import { newCard } from './srs';
import { DEFAULT_SETTINGS, type SavedWord } from './types';

const at = '2026-03-01T09:00:00.000Z';
const word = (id: string): SavedWord => ({
  id,
  word: id.split('|')[0]!,
  pinyin: id.split('|')[1]!,
  meaning: 'm',
  status: 'learning',
  card: newCard(new Date(at)),
  addedAt: at,
  updatedAt: at,
});

describe('LearningStore', () => {
  it('starts empty with default settings', async () => {
    const store = await LearningStore.open();
    expect(await store.loadAll()).toEqual({ settings: DEFAULT_SETTINGS, progress: [], words: [], reviewLog: [] });
  });

  it('saves and reloads settings, progress and words', async () => {
    const store = await LearningStore.open();
    await store.saveSettings({ ...DEFAULT_SETTINGS, targetLevel: 3.5 });
    await store.saveProgress({ storyId: 's1', title: 't', storyDate: '2026-03-01', topic: 'food', quizAnswers: [0, 1, null], quizCorrect: 1, quizTotal: 3, updatedAt: at });
    await store.saveWord(word('菜单|cài dān'));
    store.close();
    const reopened = await LearningStore.open();
    const data = await reopened.loadAll();
    expect(data.settings.targetLevel).toBe(3.5);
    expect(data.progress[0]!.quizAnswers).toEqual([0, 1, null]);
    expect(data.words.map((w) => w.id)).toEqual(['菜单|cài dān']);
  });

  it('records reviews and deletes a word together with its history', async () => {
    const store = await LearningStore.open();
    await store.saveWord(word('a|a'));
    await store.saveWord(word('b|b'));
    const log = await store.recordReview(word('a|a'), { wordId: 'a|a', grade: 3, reviewedAt: at, state: 0, scheduledDays: 0 });
    expect(log.id).toBeTypeOf('number');
    await store.recordReview(word('b|b'), { wordId: 'b|b', grade: 1, reviewedAt: at, state: 0, scheduledDays: 0 });
    await store.deleteWord('a|a');
    const data = await store.loadAll();
    expect(data.words.map((w) => w.id)).toEqual(['b|b']);
    expect(data.reviewLog.map((l) => l.wordId)).toEqual(['b|b']);
  });

  it('exports, validates and imports a backup, replacing existing data', async () => {
    const source = await LearningStore.open('source');
    await source.saveSettings({ ...DEFAULT_SETTINGS, targetLevel: 4 });
    await source.saveWord(word('a|a'));
    await source.recordReview(word('a|a'), { wordId: 'a|a', grade: 4, reviewedAt: at, state: 0, scheduledDays: 0 });
    const backup = await source.exportBackup(new Date(at));

    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok).toBe(true);

    const target = await LearningStore.open('target');
    await target.saveWord(word('old|old'));
    if (parsed.ok) await target.importBackup(parsed.backup);
    const data = await target.loadAll();
    expect(data.settings.targetLevel).toBe(4);
    expect(data.words.map((w) => w.id)).toEqual(['a|a']);
    expect(data.reviewLog).toHaveLength(1);
  });

  it('clears everything on reset', async () => {
    const store = await LearningStore.open();
    await store.saveWord(word('a|a'));
    await store.saveSettings({ ...DEFAULT_SETTINGS, targetLevel: 5 });
    await store.clearAll();
    expect(await store.loadAll()).toEqual({ settings: DEFAULT_SETTINGS, progress: [], words: [], reviewLog: [] });
  });
});

describe('parseBackup', () => {
  it('rejects invalid JSON, other files and damaged backups with a clear message', () => {
    expect(parseBackup('{oops')).toEqual({ ok: false, error: 'This file is not valid JSON.' });
    expect(parseBackup('{"hello":1}')).toEqual({ ok: false, error: 'This file is not a Chinese Reading Companion backup.' });
    const damaged = parseBackup(JSON.stringify({ app: 'chinese-reading-companion', formatVersion: 1, exportedAt: at, settings: {}, progress: [], words: [], reviewLog: [] }));
    expect(damaged.ok).toBe(false);
    if (!damaged.ok) expect(damaged.error).toMatch(/damaged or from an unsupported version/);
  });
});
