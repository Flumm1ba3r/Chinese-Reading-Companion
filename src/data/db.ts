import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  BackupSchema,
  DATA_FORMAT_VERSION,
  DEFAULT_SETTINGS,
  SettingsSchema,
  type Backup,
  type LearningData,
  type ReviewLog,
  type SavedWord,
  type Settings,
  type StoryProgress,
} from './types';

interface CompanionDB extends DBSchema {
  settings: { key: string; value: Settings };
  progress: { key: string; value: StoryProgress };
  words: { key: string; value: SavedWord };
  reviewLog: { key: number; value: ReviewLog; indexes: { byWord: string } };
}

export const DB_NAME = 'chinese-reading-companion';
const DB_VERSION = 1;
const SETTINGS_KEY = 'settings';

/** A thin, typed wrapper around IndexedDB for the learner's personal data. */
export class LearningStore {
  private constructor(private readonly db: IDBPDatabase<CompanionDB>) {}

  static async open(name = DB_NAME): Promise<LearningStore> {
    const db = await openDB<CompanionDB>(name, DB_VERSION, {
      upgrade(database) {
        database.createObjectStore('settings');
        database.createObjectStore('progress', { keyPath: 'storyId' });
        database.createObjectStore('words', { keyPath: 'id' });
        const log = database.createObjectStore('reviewLog', { keyPath: 'id', autoIncrement: true });
        log.createIndex('byWord', 'wordId');
      },
    });
    return new LearningStore(db);
  }

  close(): void {
    this.db.close();
  }

  async loadAll(): Promise<LearningData> {
    const [stored, progress, words, reviewLog] = await Promise.all([
      this.db.get('settings', SETTINGS_KEY),
      this.db.getAll('progress'),
      this.db.getAll('words'),
      this.db.getAll('reviewLog'),
    ]);
    const parsed = SettingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...stored });
    return { settings: parsed.success ? parsed.data : DEFAULT_SETTINGS, progress, words, reviewLog };
  }

  async saveSettings(settings: Settings): Promise<void> {
    await this.db.put('settings', settings, SETTINGS_KEY);
  }

  async saveProgress(progress: StoryProgress): Promise<void> {
    await this.db.put('progress', progress);
  }

  async saveWord(word: SavedWord): Promise<void> {
    await this.db.put('words', word);
  }

  async deleteWord(id: string): Promise<void> {
    const tx = this.db.transaction(['words', 'reviewLog'], 'readwrite');
    await tx.objectStore('words').delete(id);
    const logs = await tx.objectStore('reviewLog').index('byWord').getAllKeys(id);
    await Promise.all(logs.map((key) => tx.objectStore('reviewLog').delete(key)));
    await tx.done;
  }

  /** Saves a reviewed card and its log entry together. Returns the log entry with its id. */
  async recordReview(word: SavedWord, log: ReviewLog): Promise<ReviewLog> {
    const tx = this.db.transaction(['words', 'reviewLog'], 'readwrite');
    await tx.objectStore('words').put(word);
    const { id: _ignored, ...entry } = log;
    const id = await tx.objectStore('reviewLog').add(entry as ReviewLog);
    await tx.done;
    return { ...entry, id };
  }

  async exportBackup(now = new Date()): Promise<Backup> {
    const data = await this.loadAll();
    return {
      app: 'chinese-reading-companion',
      formatVersion: DATA_FORMAT_VERSION,
      exportedAt: now.toISOString(),
      ...data,
    };
  }

  /** Replaces all local data with a validated backup. */
  async importBackup(backup: Backup): Promise<void> {
    const tx = this.db.transaction(['settings', 'progress', 'words', 'reviewLog'], 'readwrite');
    await Promise.all([
      tx.objectStore('settings').clear(),
      tx.objectStore('progress').clear(),
      tx.objectStore('words').clear(),
      tx.objectStore('reviewLog').clear(),
    ]);
    await tx.objectStore('settings').put(backup.settings, SETTINGS_KEY);
    await Promise.all([
      ...backup.progress.map((p) => tx.objectStore('progress').put(p)),
      ...backup.words.map((w) => tx.objectStore('words').put(w)),
      ...backup.reviewLog.map((l) => {
        const { id: _ignored, ...entry } = l;
        return tx.objectStore('reviewLog').add(entry as ReviewLog);
      }),
    ]);
    await tx.done;
  }

  async clearAll(): Promise<void> {
    const tx = this.db.transaction(['settings', 'progress', 'words', 'reviewLog'], 'readwrite');
    await Promise.all(['settings', 'progress', 'words', 'reviewLog'].map((s) => tx.objectStore(s as 'words').clear()));
    await tx.done;
  }
}

export type BackupParseResult = { ok: true; backup: Backup } | { ok: false; error: string };

export function parseBackup(text: string): BackupParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' };
  }
  if (typeof json === 'object' && json !== null && (json as { app?: unknown }).app !== 'chinese-reading-companion') {
    return { ok: false, error: 'This file is not a Chinese Reading Companion backup.' };
  }
  const parsed = BackupSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `The backup is damaged or from an unsupported version${issue ? ` (${issue.path.join('.')}: ${issue.message})` : ''}.` };
  }
  return { ok: true, backup: parsed.data };
}
