import { storiesInPath } from '../content/api';
import { useManifest, usePaths } from '../content/hooks';
import { EmptyState, ErrorMessage, Loading, PageTitle } from '../components/Status';
import { StoryCard } from '../components/StoryCard';
import { Icon } from '../components/Icon';
import { href } from '../lib/router';

export function PathsPage() {
  const paths = usePaths();
  const manifest = useManifest();
  return (
    <>
      <PageTitle subtitle="Themed series of stories that build on each other.">Learning paths</PageTitle>
      {(paths.status === 'loading' || manifest.status === 'loading') && <Loading />}
      {paths.status === 'error' && <ErrorMessage error={paths.error} onRetry={paths.retry} />}
      {paths.status !== 'error' && manifest.status === 'error' && <ErrorMessage error={manifest.error} onRetry={manifest.retry} />}
      {paths.status === 'ready' && manifest.status === 'ready' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {paths.data.map((p) => {
            const count = storiesInPath(manifest.data, p.id).length;
            return (
              <a
                key={p.id}
                href={href(`paths/${p.id}`)}
                className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm hover:border-accent-600/40 dark:border-stone-800 dark:bg-stone-900"
              >
                <p className="hanzi text-sm text-accent-700 dark:text-accent-100">{p.titleChinese}</p>
                <p className="font-medium">{p.title}</p>
                <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{p.description}</p>
                <p className="mt-3 text-xs text-stone-600 dark:text-stone-400">
                  {count === 0 ? 'No stories yet' : `${count} ${count === 1 ? 'story' : 'stories'}`}
                </p>
              </a>
            );
          })}
        </div>
      )}
    </>
  );
}

export function PathPage({ id }: { id: string }) {
  const paths = usePaths();
  const manifest = useManifest();
  if (paths.status === 'loading' || manifest.status === 'loading') return <Loading />;
  if (paths.status === 'error') return <ErrorMessage error={paths.error} onRetry={paths.retry} />;
  if (manifest.status === 'error') return <ErrorMessage error={manifest.error} onRetry={manifest.retry} />;

  const path = paths.data.find((p) => p.id === id);
  if (!path) return <EmptyState title="This learning path does not exist." />;
  const stories = storiesInPath(manifest.data, path.id);
  return (
    <>
      <a href={href('paths')} className="mb-4 inline-flex items-center gap-1 text-sm text-stone-600 hover:text-stone-900 dark:text-stone-400">
        <Icon name="back" className="size-4" /> All paths
      </a>
      <PageTitle subtitle={path.description}>
        {path.title} <span className="hanzi font-normal text-stone-600 dark:text-stone-400">{path.titleChinese}</span>
      </PageTitle>
      {stories.length === 0 ? (
        <EmptyState title="No stories in this path yet">New stories are added to paths as they are generated.</EmptyState>
      ) : (
        <ol className="grid gap-3">
          {stories.map((s, i) => (
            <li key={s.id}>
              <StoryCard story={s} label={`Step ${s.pathStep ?? i + 1}`} />
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
