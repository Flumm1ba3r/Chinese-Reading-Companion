import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { clearContentCache } from '../content/hooks';
import { contentFetch, sampleStory } from '../test/fixtures';

async function openStory() {
  vi.stubGlobal('fetch', contentFetch());
  window.location.hash = '#/story/sample-first-sichuan-meal';
  render(<App />);
  await screen.findByRole('heading', { level: 1, name: '有一点辣' });
  return userEvent.setup();
}

beforeEach(() => {
  clearContentCache();
  localStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

describe('story reading', () => {
  it('opens a word explanation with context, example and HSK marker', async () => {
    const user = await openStory();
    const story = screen.getByRole('region', { name: 'Story' });
    await user.click(within(story).getAllByRole('button', { name: '紧张, jǐn zhāng' })[0]!);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('nervous; tense');
    expect(dialog).toHaveTextContent('He feels nervous because there are so many unfamiliar dishes.');
    expect(dialog).toHaveTextContent('考试以前我很紧张。');
    expect(dialog).toHaveTextContent('HSK 4');
    expect(dialog).not.toHaveTextContent('estimate');
    expect(dialog).toHaveTextContent('New in this story');
  });

  it('drills into a character and back, without inventing missing details', async () => {
    const user = await openStory();
    await user.click(within(screen.getByRole('region', { name: 'Story' })).getAllByRole('button', { name: '紧张, jǐn zhāng' })[0]!);
    await user.click(screen.getByRole('button', { name: 'Character 紧, jǐn' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('tight; tense; urgent');
    expect(dialog).toHaveTextContent('要紧');

    await user.click(screen.getByRole('button', { name: /Back to the word/ }));
    await user.click(screen.getByRole('button', { name: 'Character 张, zhāng' }));
    expect(await screen.findByText(/From the CC-CEDICT dictionary/)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveTextContent('sheet of paper');
  });

  it('explains each character of a name from the dictionary', async () => {
    const user = await openStory();
    await user.click(within(screen.getByRole('region', { name: 'Story' })).getAllByRole('button', { name: '小林, Xiǎo Lín' })[0]!);
    await user.click(screen.getByRole('button', { name: 'Character 小, Xiǎo' }));
    expect(await screen.findByText(/small; tiny/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Back to the word/ }));
    await user.click(screen.getByRole('button', { name: 'Character 林, Lín' }));
    expect(await screen.findByText(/woods; forest/)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveTextContent('surname Lin');
  });

  it('says so plainly when the dictionary has no entry', async () => {
    vi.stubGlobal(
      'fetch',
      contentFetch({ 'characters.json': () => new Response(JSON.stringify({ schemaVersion: 1, source: 's', license: 'l', characters: {} })) }),
    );
    window.location.hash = '#/story/sample-first-sichuan-meal';
    render(<App />);
    await screen.findByRole('heading', { level: 1, name: '有一点辣' });
    const user = userEvent.setup();
    await user.click(within(screen.getByRole('region', { name: 'Story' })).getAllByRole('button', { name: '紧张, jǐn zhāng' })[0]!);
    await user.click(screen.getByRole('button', { name: 'Character 张, zhāng' }));
    expect(await screen.findByText('No dictionary entry is available for 张. Here it is read zhāng.')).toBeInTheDocument();
  });

  it('tells a failed dictionary download apart from a missing entry', async () => {
    vi.stubGlobal('fetch', contentFetch({ 'characters.json': () => Promise.reject(new TypeError('offline')) }));
    window.location.hash = '#/story/sample-first-sichuan-meal';
    render(<App />);
    await screen.findByRole('heading', { level: 1, name: '有一点辣' });
    const user = userEvent.setup();
    await user.click(within(screen.getByRole('region', { name: 'Story' })).getAllByRole('button', { name: '紧张, jǐn zhāng' })[0]!);
    await user.click(screen.getByRole('button', { name: 'Character 张, zhāng' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The character dictionary could not be loaded; here 张 is read zhāng.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByText(/No dictionary entry/)).not.toBeInTheDocument();
  });

  it('warns when a word\'s reading conflicts with the HSK list', async () => {
    const story = JSON.parse(JSON.stringify(sampleStory()));
    Object.assign(story.vocabulary.find((v: { word: string }) => v.word === '紧张'), { pinyinUncertain: true, listPinyin: ['jǐn zhāng'], pinyin: 'jǐn zhàng' });
    vi.stubGlobal('fetch', contentFetch({ 'stories/sample-first-sichuan-meal.json': () => new Response(JSON.stringify(story)) }));
    window.location.hash = '#/story/sample-first-sichuan-meal';
    render(<App />);
    await screen.findByRole('heading', { level: 1, name: '有一点辣' });
    const user = userEvent.setup();
    await user.click(within(screen.getByRole('region', { name: 'Story' })).getAllByRole('button', { name: '紧张, jǐn zhāng' })[0]!);
    expect(screen.getByRole('note')).toHaveTextContent('differs from the HSK word list (list: jǐn zhāng)');
  });

  it('explains words in the title too', async () => {
    const user = await openStory();
    const title = screen.getByRole('heading', { level: 1, name: '有一点辣' });
    await user.click(within(title).getByRole('button', { name: '辣, là' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('spicy; hot (taste)');
  });

  it('loads the character dictionary only once a character is opened', async () => {
    const user = await openStory();
    const fetched: string[] = [];
    const base = contentFetch();
    vi.stubGlobal('fetch', ((input: RequestInfo | URL) => {
      fetched.push(String(input));
      return base(input);
    }) as typeof fetch);
    await user.click(within(screen.getByRole('region', { name: 'Story' })).getAllByRole('button', { name: '米饭, mǐ fàn' })[0]!);
    expect(fetched.some((u) => u.endsWith('characters.json'))).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Character 饭, fàn' }));
    expect(await within(screen.getByRole('dialog')).findByRole('button', { name: 'Save character' })).toBeInTheDocument();
  });

  it('shows measure words from the dictionary separately', async () => {
    const user = await openStory();
    await user.click(within(screen.getByRole('region', { name: 'Story' })).getAllByRole('button', { name: '米饭, mǐ fàn' })[0]!);
    await user.click(screen.getByRole('button', { name: 'Character 饭, fàn' }));
    expect(await screen.findByText(/Measure words?:/)).toHaveTextContent('碗 (wǎn)');
  });

  it('shows a quick gloss for words that are not target vocabulary', async () => {
    const user = await openStory();
    await user.click(within(screen.getByRole('region', { name: 'Story' })).getAllByRole('button', { name: '北京, Běi jīng' })[0]!);
    expect(screen.getByRole('dialog')).toHaveTextContent('Quick gloss from the story');
  });

  it('explains tone changes and closes with Escape, returning focus', async () => {
    const user = await openStory();
    const word = within(screen.getByRole('region', { name: 'Story' })).getAllByRole('button', { name: '不过, bù guò' })[0]!;
    await user.click(word);
    expect(screen.getByRole('dialog')).toHaveTextContent('不 is read bú here');
    expect(screen.getByRole('dialog')).toHaveTextContent('The pinyin shown is the dictionary tone.');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(word).toHaveFocus();
  });

  it('switches between Chinese, pinyin, English and learning views', async () => {
    const user = await openStory();
    const story = () => screen.getByRole('region', { name: 'Story' });
    expect(story().querySelector('ruby')).toBeNull();

    await user.click(screen.getByRole('button', { name: /^Pinyin:/ }));
    expect(story().querySelectorAll('rt').length).toBeGreaterThan(100);
    expect(story()).toHaveTextContent('Xiǎo');

    await user.click(screen.getByRole('button', { name: /^English:/ }));
    expect(story()).toHaveTextContent('Xiao Lin has been working in Beijing for three months now.');
    expect(within(story()).queryAllByRole('button')).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: /^Learn:/ }));
    expect(story().querySelectorAll('rt').length).toBeGreaterThan(100);
    expect(story()).toHaveTextContent('The waiter smiled and answered');
    expect(localStorage.getItem('crc.view')).toBe('learning');
  });

  it('runs the quiz, then asks for and records a difficulty rating', async () => {
    const user = await openStory();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    const quiz = screen.getByRole('region', { name: 'Check your understanding' });

    await user.click(within(quiz).getByRole('button', { name: /西红柿鸡蛋面/ }));
    expect(quiz).toHaveTextContent('Correct.');
    await user.click(within(quiz).getByRole('button', { name: /一点也不辣/ }));
    expect(quiz).toHaveTextContent('Not quite.');
    expect(within(quiz).getByRole('button', { name: /一点也不辣/ })).toBeDisabled();
    await user.click(within(quiz).getByRole('button', { name: /少放辣/ }));
    expect(quiz).toHaveTextContent('You got 2 of 3 right.');

    await user.click(screen.getByRole('radio', { name: 'Hard' }));
    expect(screen.getByRole('radio', { name: 'Hard' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('region', { name: 'Story complete' })).toHaveTextContent('Quiz: 2 of 3 · Difficulty: Hard');
  });

  it('shows grammar points and the key word list', async () => {
    const user = await openStory();
    expect(screen.getByRole('region', { name: 'Grammar in this story' })).toHaveTextContent('对 + person + 来说');
    await user.click(within(screen.getByRole('region', { name: 'Key words' })).getByRole('button', { name: /原来/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent('it turns out; originally');
  });
});
