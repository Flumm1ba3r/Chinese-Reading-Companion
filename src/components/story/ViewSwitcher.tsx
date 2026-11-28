import type { StoryView } from './StoryText';

const VIEWS: { id: StoryView; label: string; title: string }[] = [
  { id: 'chinese', label: '汉字', title: 'Chinese' },
  { id: 'pinyin', label: 'Pinyin', title: 'Chinese with pinyin' },
  { id: 'english', label: 'English', title: 'English translation' },
  { id: 'learning', label: 'Learn', title: 'Sentence by sentence with pinyin and English' },
];

export function ViewSwitcher({ value, onChange }: { value: StoryView; onChange: (view: StoryView) => void }) {
  return (
    <div role="group" aria-label="Story view" className="grid grid-cols-4 gap-1 rounded-xl bg-stone-200/70 p-1 dark:bg-stone-800">
      {VIEWS.map((v) => (
        <button
          key={v.id}
          type="button"
          title={v.title}
          aria-label={`${v.label}: ${v.title}`}
          aria-pressed={value === v.id}
          onClick={() => onChange(v.id)}
          className="rounded-lg px-2 py-1.5 text-sm font-medium text-stone-600 aria-pressed:bg-white aria-pressed:text-stone-900 aria-pressed:shadow-sm dark:text-stone-300 dark:aria-pressed:bg-stone-950 dark:aria-pressed:text-white"
        >
          <span className={v.id === 'chinese' ? 'hanzi' : undefined}>{v.label}</span>
        </button>
      ))}
    </div>
  );
}
