import { useCallback, useState } from 'react';
import { useLearningData, type NewWord, type StoryRef } from '../data/LearningDataContext';
import { WordActions } from '../components/story/WordActions';
import { StoryTitle } from '../components/story/StoryTitle';
import { hskLabel } from '../components/story/WordPanel';
import { useManifest, useStory } from '../content/hooks';
import { ErrorMessage, Loading } from '../components/Status';
import { StoryMeta, formatDate } from '../components/StoryCard';
import { Icon } from '../components/Icon';
import { StoryText, type StoryView, type TokenRef } from '../components/story/StoryText';
import { ViewSwitcher } from '../components/story/ViewSwitcher';
import { WordPanel } from '../components/story/WordPanel';
import { GrammarSection } from '../components/story/GrammarSection';
import { Quiz, quizScore } from '../components/story/Quiz';
import { DifficultyRating } from '../components/story/DifficultyRating';
import { RATING_LABELS } from '../domain/difficulty';
import { href } from '../lib/router';
import { readPreference, writePreference } from '../lib/preferences';
import type { Story, Token } from '../schemas/story.schema';

const VIEWS = ['chinese', 'pinyin', 'english', 'learning'] as const;

type Selection = { token: Token; sentenceEnglish: string; sentence?: string; ref?: TokenRef };

/** What gets saved to the learner's collection for a tapped word. */
function selectionSource(story: Story, selection: Selection): NewWord['source'] {
  const vocab = story.vocabulary.find((v) => v.word === selection.token.vocab);
  const sentence = selection.sentence ?? story.sentences.find((s) => s.chinese.includes(vocab?.word ?? selection.token.text))?.chinese ?? '';
  return { storyId: story.id, storyTitle: story.title, sentence, sentenceEnglish: selection.sentenceEnglish };
}

export function wordToSave(story: Story, selection: Selection): NewWord | null {
  const { token } = selection;
  const vocab = story.vocabulary.find((v) => v.word === token.vocab);
  const source = selectionSource(story, selection);
  if (vocab) {
    return {
      word: vocab.word,
      pinyin: vocab.pinyin,
      meaning: vocab.meaning,
      ...(vocab.partOfSpeech ? { partOfSpeech: vocab.partOfSpeech } : {}),
      hskLabel: hskLabel(vocab),
      example: vocab.example,
      source,
    };
  }
  if (!token.pinyin) return null;
  return { word: token.text, pinyin: token.pinyin, meaning: token.gloss ?? '', source };
}

function KeyWords({ story, onSelect }: { story: Story; onSelect: (s: Selection) => void }) {
  if (story.vocabulary.length === 0) return null;
  return (
    <section aria-labelledby="words-heading" className="mt-10">
      <h2 id="words-heading" className="mb-3 text-lg font-semibold">
        Key words
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {story.vocabulary.map((v) => (
          <li key={v.word}>
            <button
              type="button"
              onClick={() =>
                onSelect({
                  token: { text: v.word, pinyin: v.pinyin, vocab: v.word },
                  sentenceEnglish: story.sentences.find((s) => s.chinese.includes(v.word))?.english ?? '',
                })
              }
              className="flex w-full items-baseline gap-3 rounded-lg border border-stone-200 bg-white px-3 py-2 text-left hover:border-accent-600/50 dark:border-stone-800 dark:bg-stone-900"
            >
              <span lang="zh-CN" className="hanzi text-lg">
                {v.word}
              </span>
              <span className="text-sm text-stone-600 dark:text-stone-400">{v.pinyin}</span>
              <span className="ml-auto truncate text-sm text-stone-700 dark:text-stone-300">{v.meaning}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StoryPage({ id }: { id: string }) {
  const manifest = useManifest();
  const story = useStory(id, manifest.status === 'ready' ? manifest.data : undefined);
  const [view, setView] = useState<StoryView>(() => readPreference('view', VIEWS, 'chinese'));
  const [highlight, setHighlight] = useState(() => readPreference('highlight', ['on', 'off'], 'on') === 'on');
  const [selection, setSelection] = useState<Selection | null>(null);
  const closePanel = useCallback(() => setSelection(null), []);

  const learning = useLearningData();

  if (manifest.status === 'error') return <ErrorMessage error={manifest.error} onRetry={manifest.retry} />;
  if (story.status === 'error') return <ErrorMessage error={story.error} onRetry={story.retry} />;
  if (story.status === 'loading' || learning.status === 'loading') return <Loading label="Loading story…" />;

  const s = story.data;
  const changeView = (v: StoryView) => {
    setView(v);
    writePreference('view', v);
  };
  const toggleHighlight = () => {
    setHighlight((h) => {
      writePreference('highlight', h ? 'off' : 'on');
      return !h;
    });
  };
  const ref: StoryRef = { id: s.id, title: s.title, date: s.date, topic: s.topic };
  const progress = learning.data.progress.find((p) => p.storyId === s.id);
  const answers = progress?.quizAnswers.length === s.questions.length ? progress.quizAnswers : null;
  const quizDone = answers !== null && answers.every((a) => a !== null);
  const rating = progress?.rating;
  const toSave = selection ? wordToSave(s, selection) : null;

  return (
    <article>
      <a href={href('')} className="mb-4 inline-flex items-center gap-1 text-sm text-stone-600 hover:text-stone-900 dark:text-stone-400">
        <Icon name="back" className="size-4" /> Back
      </a>
      <header className="mb-5">
        <StoryTitle story={s} onSelect={(token) => setSelection({ token, sentenceEnglish: s.titleEnglish, sentence: s.title })} />
        <p className="mt-1 text-stone-600 dark:text-stone-400">
          {s.titlePinyin} · {s.titleEnglish} · {formatDate(s.date)}
        </p>
        <div className="mt-2">
          <StoryMeta story={s} />
        </div>
        {s.isFixture && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
            Hand-written sample story for trying out the app. It was not generated by Claude.
          </p>
        )}
      </header>

      <div className="sticky top-[57px] z-10 -mx-4 bg-paper/95 px-4 py-2 backdrop-blur md:top-0 md:-mx-8 md:px-8 dark:bg-paper-dark/95">
        <ViewSwitcher value={view} onChange={changeView} />
      </div>

      <div className="mt-2 mb-4 flex items-center justify-between gap-3 text-sm text-stone-600 dark:text-stone-400">
        <p>{view === 'english' ? 'Switch back to a Chinese view to look up words.' : 'Tap any word for its meaning.'}</p>
        {view !== 'english' && (
          <label className="flex shrink-0 items-center gap-2">
            <input type="checkbox" checked={highlight} onChange={toggleHighlight} className="size-4 accent-accent-600" />
            Underline key words
          </label>
        )}
      </div>

      <section aria-label="Story">
        <StoryText
          sentences={s.sentences}
          view={view}
          highlightVocabulary={highlight}
          selected={selection?.ref}
          onSelect={(ref) => {
            const sentence = s.sentences[ref.sentence]!;
            setSelection({ token: sentence.tokens[ref.token]!, sentenceEnglish: sentence.english, sentence: sentence.chinese, ref });
          }}
        />
      </section>

      <KeyWords story={s} onSelect={setSelection} />
      <GrammarSection grammar={s.grammar} />
      <Quiz
        questions={s.questions}
        initialAnswers={answers ?? undefined}
        onAnswer={(a) => void learning.recordQuiz(ref, a, quizScore(s.questions, a), s.questions.length)}
      />
      {quizDone && <DifficultyRating value={rating} onRate={(r) => void learning.rateStory(ref, r)} />}

      {quizDone && rating && (
        <section aria-labelledby="done-heading" className="mt-6 rounded-xl bg-emerald-50 p-4 text-emerald-950 dark:bg-emerald-900/30 dark:text-emerald-50">
          <h2 id="done-heading" className="font-semibold">
            Story complete
          </h2>
          <p className="mt-1 text-sm">
            Quiz: {progress?.quizCorrect ?? 0} of {s.questions.length} · Difficulty: {RATING_LABELS[rating]}
          </p>
          <div className="mt-3 flex flex-wrap gap-4 text-sm font-medium">
            <a href={href('explore')} className="underline">
              Find another story
            </a>
            <a href={href('progress')} className="underline">
              See your progress
            </a>
          </div>
        </section>
      )}

      {selection && (
        <WordPanel
          key={`${selection.token.text}-${selection.ref?.sentence ?? 'k'}-${selection.ref?.token ?? ''}`}
          story={s}
          token={selection.token}
          sentenceEnglish={selection.sentenceEnglish}
          onClose={closePanel}
          actions={toSave ? <WordActions word={toSave} /> : undefined}
          characterActions={(c) => (
            <WordActions kind="character" word={{ word: c.char, pinyin: c.pinyin, meaning: c.meaning, source: selectionSource(s, selection) }} />
          )}
        />
      )}
    </article>
  );
}
