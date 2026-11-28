import { latestStory } from '../content/api';
import { useManifest } from '../content/hooks';
import { EmptyState, ErrorMessage, Loading, PageTitle } from '../components/Status';
import { StoryCard } from '../components/StoryCard';
import { href } from '../lib/router';
import { useLearningData } from '../data/LearningDataContext';
import { summarise } from '../domain/stats';
import { formatLevel } from '../domain/difficulty';

function LearningSummary() {
  const { status, data, now } = useLearningData();
  if (status === 'loading') return null;
  const s = summarise(data, now());
  return (
    <section aria-labelledby="summary-heading" className="grid gap-3 sm:grid-cols-2">
      <h2 id="summary-heading" className="sr-only">
        Your learning
      </h2>
      <a
        href={href('review')}
        className="rounded-xl border border-stone-200 bg-white p-4 hover:border-accent-600/40 dark:border-stone-800 dark:bg-stone-900"
      >
        <p className="text-sm text-stone-600 dark:text-stone-400">Words to review</p>
        <p className="text-2xl font-semibold tabular-nums">{s.wordsDue}</p>
        <p className="text-xs text-stone-600 dark:text-stone-400">{s.wordsDue > 0 ? 'Review now →' : `${s.wordsLearning} words in your review list`}</p>
      </a>
      <a
        href={href('progress')}
        className="rounded-xl border border-stone-200 bg-white p-4 hover:border-accent-600/40 dark:border-stone-800 dark:bg-stone-900"
      >
        <p className="text-sm text-stone-600 dark:text-stone-400">Stories completed</p>
        <p className="text-2xl font-semibold tabular-nums">{s.storiesCompleted}</p>
        <p className="text-xs text-stone-600 dark:text-stone-400">Target {formatLevel(data.settings.targetLevel)}</p>
      </a>
    </section>
  );
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return '早上好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export function TodayPage() {
  const manifest = useManifest();
  return (
    <>
      <PageTitle subtitle="One short story, a few new words, about 10–15 minutes.">
        <span className="hanzi">{greeting()}</span>
      </PageTitle>
      {manifest.status === 'loading' && <Loading label="Loading today's story…" />}
      {manifest.status === 'error' && <ErrorMessage error={manifest.error} onRetry={manifest.retry} />}
      {manifest.status === 'ready' &&
        (() => {
          const latest = latestStory(manifest.data);
          if (!latest) {
            return (
              <EmptyState title="No stories published yet">
                The first daily story appears here once the generation workflow has run.
              </EmptyState>
            );
          }
          const others = manifest.data.stories.filter((s) => s.id !== latest.id).slice(0, 3);
          return (
            <div className="space-y-8">
              <section aria-labelledby="today-heading">
                <h2 id="today-heading" className="sr-only">
                  Today's story
                </h2>
                <StoryCard story={latest} label={latest.isFixture ? 'Sample story' : "Today's story"} />
                <a
                  href={href(`story/${latest.id}`)}
                  className="mt-3 inline-flex items-center justify-center rounded-lg bg-accent-600 px-4 py-2.5 font-medium text-white hover:bg-accent-700"
                >
                  Start reading
                </a>
                {latest.isFixture && (
                  <p className="mt-3 text-sm text-stone-600 dark:text-stone-400">
                    This is a hand-written sample. Daily stories will replace it once generation is switched on.
                  </p>
                )}
              </section>
              <LearningSummary />
              {others.length > 0 && (
                <section aria-labelledby="recent-heading">
                  <h2 id="recent-heading" className="mb-3 font-medium">
                    Recent stories
                  </h2>
                  <div className="grid gap-3">
                    {others.map((s) => (
                      <StoryCard key={s.id} story={s} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          );
        })()}
    </>
  );
}
