import { RATINGS, RATING_LABELS, type Rating } from '../../domain/difficulty';

export function DifficultyRating({ value, onRate }: { value?: Rating; onRate: (rating: Rating) => void }) {
  return (
    <section aria-labelledby="rating-heading" className="mt-10 rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
      <h2 id="rating-heading" className="font-semibold">
        How difficult was this story?
      </h2>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
        Your rating is used to suggest an easier or harder level. It never changes your level by itself.
      </p>
      <div role="radiogroup" aria-labelledby="rating-heading" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {RATINGS.map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={value === r}
            onClick={() => onRate(r)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm hover:border-accent-600 aria-checked:border-accent-600 aria-checked:bg-accent-600 aria-checked:text-white dark:border-stone-700"
          >
            {RATING_LABELS[r]}
          </button>
        ))}
      </div>
    </section>
  );
}
