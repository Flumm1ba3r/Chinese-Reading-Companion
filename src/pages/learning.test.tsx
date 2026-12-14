import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { clearContentCache } from '../content/hooks';
import { LearningStore } from '../data/db';
import { contentFetch } from '../test/fixtures';
import { matchesSearch, normaliseForSearch } from './VocabularyPage';

const STORY = '#/story/sample-first-sichuan-meal';

async function renderAt(hash: string) {
  vi.stubGlobal('fetch', contentFetch());
  window.location.hash = hash;
  const view = render(<App />);
  return { user: userEvent.setup(), ...view };
}

async function go(hash: string) {
  window.location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

async function saveWordFromStory(user: ReturnType<typeof userEvent.setup>, name: string) {
  await screen.findByRole('heading', { level: 1, name: '有一点辣' });
  await user.click(within(screen.getByRole('region', { name: 'Story' })).getAllByRole('button', { name })[0]!);
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save word' }));
  await within(screen.getByRole('dialog')).findByText(/In your review list/);
  await user.keyboard('{Escape}');
}

beforeEach(() => {
  clearContentCache();
  localStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

describe('learning data', () => {
  it('saves a word from a story into the collection, stored in IndexedDB', async () => {
    const { user } = await renderAt(STORY);
    await saveWordFromStory(user, '紧张, jǐn zhāng');

    await go('#/vocabulary');
    expect(await screen.findByText('nervous; tense')).toBeInTheDocument();
    await waitFor(async () => {
      const store = await LearningStore.open();
      const data = await store.loadAll();
      store.close();
      expect(data.words.map((w) => w.id)).toEqual(['紧张|jǐn zhāng']);
      expect(data.words[0]!.source?.sentence).toBe('菜单上的菜很多，小林有点紧张。');
    });
  });

  it('saves a single character from a word breakdown as its own card', async () => {
    const { user } = await renderAt(STORY);
    await screen.findByRole('heading', { level: 1, name: '有一点辣' });
    await user.click(within(screen.getByRole('region', { name: 'Story' })).getAllByRole('button', { name: '米饭, mǐ fàn' })[0]!);
    await user.click(screen.getByRole('button', { name: 'Character 饭, fàn' }));
    await user.click(await within(screen.getByRole('dialog')).findByRole('button', { name: 'Save character' }));
    await within(screen.getByRole('dialog')).findByText(/In your review list/);
    await waitFor(async () => {
      const store = await LearningStore.open();
      const data = await store.loadAll();
      store.close();
      expect(data.words.map((w) => w.id)).toEqual(['饭|fàn']);
      expect(data.words[0]!.meaning).toMatch(/rice|meal/);
    });
  });

  it('marks a word as known and removes it after confirmation', async () => {
    const { user } = await renderAt(STORY);
    await saveWordFromStory(user, '紧张, jǐn zhāng');
    await go('#/vocabulary');
    await user.click(await screen.findByRole('button', { name: /紧张/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mark as known' }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Learn again' })).toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove…' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }));
    expect(await screen.findByText('No saved words yet')).toBeInTheDocument();
  });

  it('reviews due words with FSRS grades until the session is done', async () => {
    const { user } = await renderAt(STORY);
    await saveWordFromStory(user, '紧张, jǐn zhāng');
    await saveWordFromStory(user, '原来, yuán lái');

    await go('#/review');
    expect(await screen.findByText(/0 done · 2 to go/)).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));
    const grades = screen.getByRole('group', { name: 'How well did you remember?' });
    expect(within(grades).getAllByRole('button').map((b) => b.textContent?.replace(/\d.*/, ''))).toEqual(['Again', 'Hard', 'Good', 'Easy']);
    await user.click(within(grades).getByRole('button', { name: /Easy/ }));
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));
    await user.keyboard('4');
    expect(await screen.findByText('Session complete')).toBeInTheDocument();
    expect(screen.getByText(/2 reviews done/)).toBeInTheDocument();
  });

  it('shows an "Again" card again at once when no other card is left', async () => {
    const { user } = await renderAt(STORY);
    await saveWordFromStory(user, '紧张, jǐn zhāng');
    await go('#/review');
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));
    await user.click(within(screen.getByRole('group', { name: 'How well did you remember?' })).getByRole('button', { name: /Again/ }));
    // No waiting screen: the only remaining card comes straight back.
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));
    await user.keyboard('4');
    expect(await screen.findByText('Session complete')).toBeInTheDocument();
  });

  it('shows other due cards before an "Again" card comes back', async () => {
    const { user } = await renderAt(STORY);
    await saveWordFromStory(user, '紧张, jǐn zhāng');
    await saveWordFromStory(user, '原来, yuán lái');
    await go('#/review');
    const shown = async () => {
      await screen.findByRole('button', { name: 'Show answer' });
      return screen.getByRole('main').textContent?.includes('紧张') ? '紧张' : '原来';
    };
    const first = await shown();
    await user.click(screen.getByRole('button', { name: 'Show answer' }));
    await user.keyboard('1');
    const second = await shown();
    expect(second).not.toBe(first);
    await user.click(screen.getByRole('button', { name: 'Show answer' }));
    await user.keyboard('4');
    expect(await shown()).toBe(first);
  });

  it('remembers quiz answers and the rating, and counts the story as completed', async () => {
    const first = await renderAt(STORY);
    await screen.findByRole('heading', { level: 1, name: '有一点辣' });
    const quiz = screen.getByRole('region', { name: 'Check your understanding' });
    await first.user.click(within(quiz).getByRole('button', { name: /西红柿鸡蛋面/ }));
    await first.user.click(within(quiz).getByRole('button', { name: /有一点辣，不过很好吃/ }));
    await first.user.click(within(quiz).getByRole('button', { name: /少放辣/ }));
    await first.user.click(screen.getByRole('radio', { name: 'Very easy' }));
    first.unmount();

    const second = await renderAt(STORY);
    await screen.findByRole('heading', { level: 1, name: '有一点辣' });
    expect(screen.getByRole('radio', { name: 'Very easy' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('You got 3 of 3 right.')).toBeInTheDocument();
    second.unmount();

    await renderAt('#/progress');
    const level = await screen.findByRole('region', { name: 'Reading level' });
    expect(level).toHaveTextContent('Your targetHSK 3');
    expect(level).toHaveTextContent('HSK 3+ (3.2)');
    expect(screen.getByText('Stories completed', { selector: 'p' }).parentElement).toHaveTextContent('1');
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('applies a suggested level only when the learner accepts it', async () => {
    const { user } = await renderAt(STORY);
    await screen.findByRole('heading', { level: 1, name: '有一点辣' });
    const quiz = screen.getByRole('region', { name: 'Check your understanding' });
    for (const option of [/西红柿鸡蛋面/, /一点也不辣/, /只喝冰茶/]) await user.click(within(quiz).getByRole('button', { name: option }));
    await user.click(screen.getByRole('radio', { name: 'Very hard' }));

    await go('#/progress');
    const level = await screen.findByRole('region', { name: 'Reading level' });
    expect(level).toHaveTextContent('Your targetHSK 3');
    await user.click(within(level).getByRole('button', { name: /Use HSK 3− \(2.7\)|Use HSK 2/ }));
    expect(level).toHaveTextContent('Your targetHSK 3− (2.7)');
    expect(level).toHaveTextContent('Your recent ratings match your current level.');
  });

  it('shows the local-only data notice and rejects an invalid backup file', async () => {
    const { user } = await renderAt('#/settings');
    expect(await screen.findByText(/stored only in this browser/)).toBeInTheDocument();
    const input = screen.getByLabelText('Import backup…');
    await user.upload(input, new File(['{"hello": 1}'], 'backup.json', { type: 'application/json' }));
    expect(await screen.findByRole('status')).toHaveTextContent('This file is not a Chinese Reading Companion backup.');
  });

  it('imports a valid backup after confirmation', async () => {
    const source = await LearningStore.open('source');
    await source.saveSettings({ targetLevel: 4.5, targetSetAt: '2026-01-01T00:00:00.000Z', adaptationEnabled: false, reviewSessionSize: 20 });
    const backup = await source.exportBackup();
    source.close();

    const { user } = await renderAt('#/settings');
    await screen.findByText(/stored only in this browser/);
    await user.upload(screen.getByLabelText('Import backup…'), new File([JSON.stringify(backup)], 'b.json', { type: 'application/json' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('replaces all learning data');
    await user.click(screen.getByRole('button', { name: 'Replace my data' }));
    expect(await screen.findByText('Backup imported.')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Target level' })).toHaveValue('4.5');
  });

  it('resets all learning data only after confirming', async () => {
    const { user } = await renderAt(STORY);
    await saveWordFromStory(user, '紧张, jǐn zhāng');
    await go('#/settings');
    await user.click(await screen.findByRole('button', { name: 'Reset…' }));
    await user.click(screen.getByRole('button', { name: 'Delete all my learning data' }));
    expect(await screen.findByText('All learning data was deleted.')).toBeInTheDocument();
    await go('#/vocabulary');
    expect(await screen.findByText('No saved words yet')).toBeInTheDocument();
  });
});

describe('vocabulary search', () => {
  it('matches pinyin without tones, Chinese and English', () => {
    expect(normaliseForSearch('jǐn zhāng')).toBe('jinzhang');
    const w = { word: '紧张', pinyin: 'jǐn zhāng', meaning: 'nervous', note: 'exam' } as Parameters<typeof matchesSearch>[0];
    expect(matchesSearch(w, 'jinzhang')).toBe(true);
    expect(matchesSearch(w, 'jin zhang')).toBe(true);
    expect(matchesSearch(w, '紧')).toBe(true);
    expect(matchesSearch(w, 'NERV')).toBe(true);
    expect(matchesSearch(w, 'exam')).toBe(true);
    expect(matchesSearch(w, 'calm')).toBe(false);
    const nv = { word: '女', pinyin: 'nǚ', meaning: 'female' } as Parameters<typeof matchesSearch>[0];
    expect(normaliseForSearch('nǚ')).toBe('nv');
    expect(matchesSearch(nv, 'nv')).toBe(true);
    expect(matchesSearch(nv, 'nu')).toBe(true);
    expect(matchesSearch(nv, 'nǚ')).toBe(true);
    expect(matchesSearch({ ...nv, word: '绿', pinyin: 'lǜ' }, 'lv')).toBe(true);
  });
});
