import { listedStories, nextStory } from '../content/api';
import { NewStoryButton } from '../components/NewStoryButton';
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
  const learning = useLearningData();
  return (
    <>
      <PageTitle subtitle="One short story, a few new words, about 10–15 minutes.">
        <span className="hanzi">{greeting()}</span>
      </PageTitle>
      {(manifest.status === 'loading' || learning.status === 'loading') && <Loading label="Loading stories…" />}
      {manifest.status === 'error' && <ErrorMessage error={manifest.error} onRetry={manifest.retry} />}
      {manifest.status === 'ready' &&
        learning.status === 'ready' &&
        (() => {
          const completed = new Set(learning.data.progress.filter((p) => p.completedAt).map((p) => p.storyId));
          const { story: featured, unread } = nextStory(manifest.data, completed);
          if (!featured) {
            return (
              <div className="space-y-6">
                <EmptyState title="No stories published yet">Generate your first story below.</EmptyState>
                <NewStoryButton manifest={manifest.data} />
              </div>
            );
          }
          const waiting = manifest.data.stories.filter((s) => s.id !== featured.id && !s.isFixture && !completed.has(s.id));
          const recent = listedStories(manifest.data).filter((s) => s.id !== featured.id && !waiting.includes(s)).slice(0, 3);
          return (
            <div className="space-y-8">
              <section aria-labelledby="today-heading">
                <h2 id="today-heading" className="sr-only">
                  Next story
                </h2>
                <StoryCard story={featured} label={featured.isFixture ? 'Sample story' : unread ? 'Next story to read' : 'Newest story'} />
                <a
                  href={href(`story/${featured.id}`)}
                  className="mt-3 inline-flex items-center justify-center rounded-lg bg-accent-600 px-4 py-2.5 font-medium text-white hover:bg-accent-700"
                >
                  {completed.has(featured.id) ? 'Read again' : 'Start reading'}
                </a>
                {featured.isFixture && (
                  <p className="mt-3 text-sm text-stone-600 dark:text-stone-400">
                    This is a hand-written sample. Generated stories will appear here once you create one.
                  </p>
                )}
              </section>
              <LearningSummary />
              {waiting.length > 0 && (
                <section aria-labelledby="unread-heading">
                  <h2 id="unread-heading" className="mb-3 font-medium">
                    Not read yet ({waiting.length})
                  </h2>
                  <div className="grid gap-3">
                    {waiting.slice(0, 5).map((s) => (
                      <StoryCard key={s.id} story={s} />
                    ))}
                  </div>
                  {waiting.length > 5 && (
                    <a href={href('explore')} className="mt-3 inline-block text-sm underline">
                      See all stories
                    </a>
                  )}
                </section>
              )}
              <NewStoryButton manifest={manifest.data} />
              {recent.length > 0 && (
                <section aria-labelledby="recent-heading">
                  <h2 id="recent-heading" className="mb-3 font-medium">
                    Recent stories
                  </h2>
                  <div className="grid gap-3">
                    {recent.map((s) => (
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
