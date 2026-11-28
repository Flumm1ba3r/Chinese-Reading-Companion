import { useRef, useState } from 'react';
import { useLearningData } from '../data/LearningDataContext';
import { parseBackup } from '../data/db';
import type { Backup } from '../data/types';
import { formatLevel } from '../domain/difficulty';
import { localDate } from '../domain/stats';
import { Loading, PageTitle } from '../components/Status';
import { readPreference, writePreference } from '../lib/preferences';

const LEVELS = Array.from({ length: 11 }, (_, i) => 1 + i * 0.5);
const SESSION_SIZES = [10, 20, 30, 50, 100];
const card = 'rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900';
const button = 'rounded-lg border border-stone-300 px-3 py-2 text-sm font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800';
const select = 'rounded-lg border border-stone-300 bg-white px-3 py-2 dark:border-stone-700 dark:bg-stone-900';

function downloadJson(filename: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function BackupSection() {
  const { now, exportBackup, importBackup } = useLearningData();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const onFile = async (file: File | undefined) => {
    setMessage(null);
    setPending(null);
    if (!file) return;
    const result = parseBackup(await file.text());
    if (result.ok) setPending(result.backup);
    else setMessage({ kind: 'error', text: result.error });
    if (fileInput.current) fileInput.current.value = '';
  };

  return (
    <section aria-labelledby="backup-heading" className={card}>
      <h2 id="backup-heading" className="font-semibold">
        Backup and move to another device
      </h2>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
        Your progress, saved words, review history and settings are stored only in this browser. They do not sync automatically.
        Export a backup file to keep a copy or to move to another device or browser, then import it there.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={button}
          onClick={async () => {
            downloadJson(`chinese-reading-backup-${localDate(now())}.json`, await exportBackup());
            setMessage({ kind: 'ok', text: 'Backup downloaded.' });
          }}
        >
          Export backup
        </button>
        <label className={`${button} cursor-pointer`}>
          Import backup…
          <input ref={fileInput} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
        </label>
      </div>
      {pending && (
        <div role="alertdialog" aria-labelledby="import-confirm" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-900/30 dark:text-amber-50">
          <p id="import-confirm">
            This backup from {new Date(pending.exportedAt).toLocaleString()} has {pending.progress.length} stories, {pending.words.length} words and{' '}
            {pending.reviewLog.length} reviews. Importing it <strong>replaces</strong> all learning data in this browser.
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="rounded-lg bg-amber-700 px-3 py-2 font-medium text-white hover:bg-amber-800"
              onClick={async () => {
                await importBackup(pending);
                setPending(null);
                setMessage({ kind: 'ok', text: 'Backup imported.' });
              }}
            >
              Replace my data
            </button>
            <button type="button" className={button} onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="status" className={`mt-3 text-sm ${message.kind === 'error' ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}

function ResetSection() {
  const { resetAll } = useLearningData();
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <section aria-labelledby="reset-heading" className={card}>
      <h2 id="reset-heading" className="font-semibold">
        Reset learning data
      </h2>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
        Deletes all progress, saved words, review history and settings from this browser. Export a backup first if you might want them
        back.
      </p>
      {!confirming ? (
        <button type="button" className={`${button} mt-3 text-red-700 dark:text-red-300`} onClick={() => { setConfirming(true); setDone(false); }}>
          Reset…
        </button>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="mr-2 text-sm font-medium">Delete everything? This cannot be undone.</p>
          <button
            type="button"
            className="rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800"
            onClick={async () => {
              await resetAll();
              setConfirming(false);
              setDone(true);
            }}
          >
            Delete all my learning data
          </button>
          <button type="button" className={button} onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      )}
      {done && (
        <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">
          All learning data was deleted.
        </p>
      )}
    </section>
  );
}

export function SettingsPage() {
  const { status, data, now, updateSettings, persistent } = useLearningData();
  const [view, setView] = useState(() => readPreference('view', ['chinese', 'pinyin', 'english', 'learning'] as const, 'chinese'));
  const [highlight, setHighlight] = useState(() => readPreference('highlight', ['on', 'off'] as const, 'on'));
  if (status === 'loading') return <Loading />;
  const { targetLevel, adaptationEnabled, reviewSessionSize } = data.settings;
  const levels = LEVELS.includes(targetLevel) ? LEVELS : [...LEVELS, targetLevel].sort((a, b) => a - b);

  return (
    <>
      <PageTitle>Settings</PageTitle>
      <div className="space-y-4">
        <section aria-labelledby="learning-heading" className={card}>
          <h2 id="learning-heading" className="mb-3 font-semibold">
            Learning
          </h2>
          <div className="space-y-4">
            <label className="flex flex-wrap items-center justify-between gap-2">
              <span>Target level</span>
              <select
                className={select}
                value={targetLevel}
                onChange={(e) => void updateSettings({ targetLevel: Number(e.target.value), targetSetAt: now().toISOString() })}
              >
                {levels.map((l) => (
                  <option key={l} value={l}>
                    {formatLevel(l)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-start justify-between gap-4">
              <span>
                Suggest level changes from my difficulty ratings
                <span className="block text-sm text-stone-600 dark:text-stone-400">
                  Suggestions appear on the Progress screen. Your target level only changes when you accept one.
                </span>
              </span>
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-accent-600"
                checked={adaptationEnabled}
                onChange={(e) => void updateSettings({ adaptationEnabled: e.target.checked })}
              />
            </label>
            <label className="flex flex-wrap items-center justify-between gap-2">
              <span>Words per review session</span>
              <select className={select} value={reviewSessionSize} onChange={(e) => void updateSettings({ reviewSessionSize: Number(e.target.value) })}>
                {SESSION_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section aria-labelledby="display-heading" className={card}>
          <h2 id="display-heading" className="mb-3 font-semibold">
            Display
          </h2>
          <div className="space-y-4">
            <label className="flex flex-wrap items-center justify-between gap-2">
              <span>Story view when opening a story</span>
              <select
                className={select}
                value={view}
                onChange={(e) => {
                  const v = e.target.value as typeof view;
                  setView(v);
                  writePreference('view', v);
                }}
              >
                <option value="chinese">汉字 (Chinese)</option>
                <option value="pinyin">Pinyin</option>
                <option value="english">English</option>
                <option value="learning">Learn</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-4">
              <span>Underline key words in stories</span>
              <input
                type="checkbox"
                className="size-5 accent-accent-600"
                checked={highlight === 'on'}
                onChange={(e) => {
                  const v = e.target.checked ? 'on' : 'off';
                  setHighlight(v);
                  writePreference('highlight', v);
                }}
              />
            </label>
          </div>
        </section>

        {!persistent && (
          <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
            This browser is not allowing the app to store data, so changes here last only until the page is closed.
          </p>
        )}
        <BackupSection />
        <ResetSection />
      </div>
    </>
  );
}
