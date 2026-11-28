import type { GrammarPoint } from '../../schemas/story.schema';
import { ExampleBlock } from './WordPanel';

export function GrammarSection({ grammar }: { grammar: GrammarPoint[] }) {
  if (grammar.length === 0) return null;
  return (
    <section aria-labelledby="grammar-heading" className="mt-10">
      <h2 id="grammar-heading" className="mb-3 text-lg font-semibold">
        Grammar in this story
      </h2>
      <div className="space-y-4">
        {grammar.map((g) => (
          <article key={g.pattern} className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
            <h3>
              <span lang="zh-CN" className="hanzi text-lg font-medium">
                {g.pattern}
              </span>
              <span className="ml-2 text-sm text-stone-600 dark:text-stone-400">{g.name}</span>
            </h3>
            <p className="mt-2">{g.explanation}</p>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">{g.usage}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg bg-stone-50 p-3 dark:bg-stone-800/60">
                <p className="mb-1 text-xs font-semibold tracking-wide text-stone-600 dark:text-stone-400 uppercase">From the story</p>
                <ExampleBlock example={g.storyExample} />
              </div>
              <div className="rounded-lg bg-stone-50 p-3 dark:bg-stone-800/60">
                <p className="mb-1 text-xs font-semibold tracking-wide text-stone-600 dark:text-stone-400 uppercase">Another example</p>
                <ExampleBlock example={g.extraExample} />
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
