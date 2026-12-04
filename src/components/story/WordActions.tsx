import { useLearningData, type NewWord } from '../../data/LearningDataContext';
import { wordId } from '../../data/types';
import { href } from '../../lib/router';

const button =
  'rounded-lg border px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50';
const primary = `${button} border-accent-600 bg-accent-600 text-white hover:bg-accent-700`;
const secondary = `${button} border-stone-300 hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800`;

/** Save / known / review controls for a word, shown at the bottom of the word panel. */
export function WordActions({ word, kind = 'word' }: { word: NewWord; kind?: 'word' | 'character' }) {
  const { data, saveWord, setWordStatus } = useLearningData();
  const saved = data.words.find((w) => w.id === wordId(word.word, word.pinyin));

  if (!saved) {
    return (
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} onClick={() => void saveWord(word, 'learning')}>
          Save {kind}
        </button>
        <button type="button" className={secondary} onClick={() => void saveWord(word, 'known')}>
          I know this
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p role="status" className="mr-auto text-sm text-stone-600 dark:text-stone-400">
        {saved.status === 'known' ? 'Marked as known' : 'In your review list'} ·{' '}
        <a href={href('vocabulary')} className="underline">
          Words
        </a>
      </p>
      {saved.status === 'known' ? (
        <button type="button" className={secondary} onClick={() => void setWordStatus(saved.id, 'learning')}>
          Learn again
        </button>
      ) : (
        <button type="button" className={secondary} onClick={() => void setWordStatus(saved.id, 'known')}>
          Mark as known
        </button>
      )}
      <button type="button" className={secondary} onClick={() => void setWordStatus(saved.id, 'review-now')}>
        Review now
      </button>
    </div>
  );
}
