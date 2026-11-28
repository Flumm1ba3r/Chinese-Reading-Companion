import type { ReactNode } from 'react';
import type { ContentError } from '../content/api';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-12 text-stone-600 dark:text-stone-400">
      <span className="size-5 animate-spin rounded-full border-2 border-stone-300 border-t-accent-600" aria-hidden="true" />
      {label}
    </div>
  );
}

export function ErrorMessage({ error, onRetry }: { error: ContentError; onRetry?: () => void }) {
  const title =
    error.kind === 'network' ? 'Could not load content' : error.kind === 'not-found' ? 'Not found' : 'This content is damaged';
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-100">
      <p className="font-medium">{title}</p>
      <p className="mt-1 text-sm">{error.message}</p>
      {onRetry && error.kind === 'network' && (
        <button type="button" onClick={onRetry} className="mt-3 rounded-lg bg-red-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-800">
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-stone-300 p-6 text-center dark:border-stone-700">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-stone-600 dark:text-stone-400">{children}</div>}
    </div>
  );
}

export function PageTitle({ children, subtitle }: { children: ReactNode; subtitle?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{children}</h1>
      {subtitle && <p className="mt-1 text-stone-600 dark:text-stone-400">{subtitle}</p>}
    </div>
  );
}
