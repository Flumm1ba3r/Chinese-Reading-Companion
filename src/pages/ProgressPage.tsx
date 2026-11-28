import { useLearningData } from '../data/LearningDataContext';
import { activityByDay, summarise, type DayActivity } from '../domain/stats';
import { explainSuggestion, formatLevel, RATING_LABELS } from '../domain/difficulty';
import { Loading, PageTitle } from '../components/Status';
import { LocalDataNote } from '../components/LocalDataNote';
import { formatDate } from '../components/StoryCard';
import { href } from '../lib/router';
import generationConfig from '../../config/generation.json';

/** Public repository, used to link to the generator settings. Override with VITE_REPOSITORY_URL for a fork. */
export const REPOSITORY_URL = import.meta.env.VITE_REPOSITORY_URL ?? 'https://github.com/Flumm1ba3r/Chinese-Reading-Companion';
const CONFIG_EDIT_URL = `${REPOSITORY_URL}/edit/main/config/generation.json`;

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
      <p className="text-sm text-stone-600 dark:text-stone-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {detail && <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">{detail}</p>}
    </div>
  );
}

/** Four steps of one hue: no activity, then light to dark by amount. */
const LEVEL_CLASSES = [
  'bg-stone-200 dark:bg-stone-800',
  'bg-accent-100 dark:bg-accent-700/40',
  'bg-red-300 dark:bg-red-600/70',
  'bg-accent-600 dark:bg-red-400',
];

function activityLevel(day: DayActivity): number {
  const amount = day.stories * 10 + day.reviews;
  if (amount === 0) return 0;
  if (amount < 10) return 1;
  if (amount < 25) return 2;
  return 3;
}

function describeDay(day: DayActivity): string {
  const parts = [];
  if (day.stories) parts.push(`${day.stories} ${day.stories === 1 ? 'story' : 'stories'}`);
  if (day.reviews) parts.push(`${day.reviews} ${day.reviews === 1 ? 'review' : 'reviews'}`);
  return `${formatDate(day.date)}: ${parts.length ? parts.join(', ') : 'no activity'}`;
}

function ActivityGrid({ days }: { days: DayActivity[] }) {
  const weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  // Pad the start so columns line up with weekdays (Monday first).
  const first = new Date(`${days[0]!.date}T00:00:00`);
  const offset = (first.getDay() + 6) % 7;
  return (
    <figure>
      <div className="grid grid-cols-7 gap-[2px]" aria-hidden="true">
        {weekdays.map((d, i) => (
          <span key={i} className="pb-1 text-center text-xs text-stone-600 dark:text-stone-400">
            {d}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`pad-${i}`} />
        ))}
        {days.map((day) => (
          <span
            key={day.date}
            title={describeDay(day)}
            className={`aspect-square rounded-[4px] ${LEVEL_CLASSES[activityLevel(day)]}`}
          />
        ))}
      </div>
      <figcaption className="mt-2 flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
        Less
        {LEVEL_CLASSES.map((c, i) => (
          <span key={i} className={`size-3 rounded-[3px] ${c}`} aria-hidden="true" />
        ))}
        More · last 4 weeks (a story counts as 10 reviews)
      </figcaption>
      <table className="sr-only">
        <caption>Activity in the last 4 weeks</caption>
        <thead>
          <tr>
            <th>Date</th>
            <th>Stories completed</th>
            <th>Reviews</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date}>
              <td>{formatDate(d.date)}</td>
              <td>{d.stories}</td>
              <td>{d.reviews}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function LevelCard() {
  const { data, now, updateSettings } = useLearningData();
  const { targetLevel, adaptationEnabled } = data.settings;
  const suggested = summarise(data, now()).suggestedLevel;
  const differs = Math.abs(suggested - targetLevel) >= 0.05;
  return (
    <section aria-labelledby="level-heading" className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
      <h2 id="level-heading" className="font-semibold">
        Reading level
      </h2>
      <dl className="mt-2 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-sm text-stone-600 dark:text-stone-400">Your target</dt>
          <dd className="text-xl font-semibold">{formatLevel(targetLevel)}</dd>
        </div>
        {adaptationEnabled && (
          <div>
            <dt className="text-sm text-stone-600 dark:text-stone-400">Suggested from your ratings</dt>
            <dd className="text-xl font-semibold">{formatLevel(suggested)}</dd>
          </div>
        )}
      </dl>
      {adaptationEnabled ? (
        <>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">{explainSuggestion(targetLevel, suggested)}</p>
          {differs && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void updateSettings({ targetLevel: suggested, targetSetAt: now().toISOString() })}
                className="rounded-lg bg-accent-600 px-3 py-2 text-sm font-medium text-white hover:bg-accent-700"
              >
                Use {formatLevel(suggested)}
              </button>
              <button
                type="button"
                onClick={() => void updateSettings({ targetSetAt: now().toISOString() })}
                className="rounded-lg border border-stone-300 px-3 py-2 text-sm font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
              >
                Keep {formatLevel(targetLevel)} and reset suggestion
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">Level suggestions are turned off in Settings.</p>
      )}
      <div className="mt-4 border-t border-stone-200 pt-3 text-sm text-stone-600 dark:border-stone-800 dark:text-stone-400">
        <p>
          New daily stories are written for <strong className="text-stone-900 dark:text-stone-100">{formatLevel(generationConfig.targetLevel)}</strong>.
          {Math.abs(generationConfig.targetLevel - targetLevel) >= 0.05 && <> That differs from your target level.</>}
        </p>
        <p className="mt-1">
          The app cannot change this by itself (it has no access to the repository). To change it, set{' '}
          <code className="rounded bg-stone-100 px-1 dark:bg-stone-800">targetLevel</code> to{' '}
          <code className="rounded bg-stone-100 px-1 dark:bg-stone-800">{targetLevel}</code> in{' '}
          <a href={CONFIG_EDIT_URL} target="_blank" rel="noreferrer" className="underline">
            config/generation.json on GitHub
          </a>{' '}
          (you need to be signed in to GitHub). Stories from the next day on use the new level.
        </p>
      </div>
    </section>
  );
}

export function ProgressPage() {
  const { status, data, now } = useLearningData();
  if (status === 'loading') return <Loading />;
  const at = now();
  const s = summarise(data, at);
  return (
    <>
      <PageTitle subtitle="What you have read and learned so far.">Progress</PageTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Stories completed" value={String(s.storiesCompleted)} />
        <Stat
          label="Quiz accuracy"
          value={s.quizAccuracy === null ? '–' : `${Math.round(s.quizAccuracy * 100)}%`}
          detail={s.quizTotal ? `${s.quizCorrect} of ${s.quizTotal} questions` : undefined}
        />
        <Stat label="Words learning" value={String(s.wordsLearning)} detail={`${s.wordsKnown} known`} />
        <Stat label="Due for review" value={String(s.wordsDue)} detail={`${s.reviewsTotal} reviews done`} />
      </div>
      {s.wordsDue > 0 && (
        <a href={href('review')} className="mt-3 inline-block text-sm font-medium text-accent-700 underline dark:text-accent-100">
          Start reviewing
        </a>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <LevelCard />
        <section aria-labelledby="ratings-heading" className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
          <h2 id="ratings-heading" className="font-semibold">
            Recent difficulty ratings
          </h2>
          {s.recentRatings.length === 0 ? (
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">Rate a story after its quiz and it appears here.</p>
          ) : (
            <ul className="mt-2 divide-y divide-stone-200 dark:divide-stone-800">
              {s.recentRatings.map((r) => (
                <li key={r.storyId} className="flex items-baseline justify-between gap-3 py-2">
                  <a href={href(`story/${r.storyId}`)} lang="zh-CN" className="hanzi truncate hover:underline">
                    {r.title}
                  </a>
                  <span className="shrink-0 text-sm text-stone-600 dark:text-stone-400">{RATING_LABELS[r.rating]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="activity-heading" className="mt-6 max-w-md">
        <h2 id="activity-heading" className="mb-3 font-semibold">
          Activity
        </h2>
        <ActivityGrid days={activityByDay(data, at, 28)} />
      </section>

      <div className="mt-8">
        <LocalDataNote />
      </div>
    </>
  );
}
