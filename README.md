# Chinese Reading Companion

A mobile-first web app for learning to read Mandarin Chinese, starting around HSK 3. Each day it offers a short story (150–250 characters) with pinyin, an English translation, tappable words and characters, grammar notes and a short quiz. Saved words are reviewed with spaced repetition.

Live site: `https://flumm1ba3r.github.io/Chinese-Reading-Companion/`

> **Status:** Phase 4 of 6 (local learning data). Reading, word explanations, quizzes, difficulty ratings, saved words, spaced-repetition review, progress and backups all work. AI story generation (Phase 5) comes next; the only story published so far is a hand-written sample, labelled "Sample" in the app.

## Reading a story

- **Views:** 汉字 (Chinese only), Pinyin (pinyin above each character), English, and Learn (each sentence with pinyin and its translation). The choice is remembered on this device.
- **Tap a word** for its meaning, its meaning in this story, an example sentence, its HSK level (with where that level comes from), and whether it is new. Words without a full entry show a short gloss.
- **Tap a character** inside the word panel for its readings, meanings, what it contributes to the word and common words containing it. Radicals, stroke order and etymology are not shown, because they are not reliably available yet.
- **Pronunciation:** pinyin always shows the dictionary tone. Tone changes in speech (不 before a fourth tone, two third tones in a row, and the notes written into the story for 一 and neutral tones) are explained in the word panel. Readings that could not be verified are marked.
- **Grammar, quiz and rating:** up to two grammar points with examples, three comprehension questions answered once each with an explanation, then a five-step difficulty rating (Very easy to Very hard).

## How it works

```text
cron-job.org ──POST──▶ GitHub Actions: generate story ──▶ commits public/content/stories/*.json
                         (ANTHROPIC_API_KEY secret)        └─▶ deploys to GitHub Pages
                                                                     │
Browser ◀────────────── static app + JSON content ◀──────────────────┘
   └── learning progress stays in the browser (IndexedDB), never in the repository
```

- **Frontend:** React, TypeScript, Vite and Tailwind CSS, served as static files by GitHub Pages. There is no server.
- **Content:** static JSON in `public/content/`, validated at runtime with Zod.
- **Generation (Phase 5):** a GitHub Actions workflow calls the Anthropic API with a key stored as a repository secret. The key never reaches the browser or the repository.
- **Your progress (Phase 4):** stored locally in your browser, with export and import for backups.

## Your learning data

Everything personal stays in your browser, in IndexedDB: quiz answers, difficulty ratings, saved words, review history and settings. Nothing is sent to a server or written to this repository, and there are no accounts.

- **It does not sync.** Each browser on each device has its own data. To move it, use **Settings → Export backup** and then **Import backup** on the other device (importing replaces the data there, after a confirmation).
- **Back up now and then.** Clearing site data in the browser deletes it. The app asks the browser to keep its storage persistent, but browsers may still remove data under storage pressure. In a private window nothing is kept after closing; the app warns when storage is unavailable.
- **Reset:** Settings → Reset deletes everything after a confirmation.

### Vocabulary review (spaced repetition)

Saved words are scheduled with **FSRS** (Free Spaced Repetition Scheduler) through the maintained [`ts-fsrs`](https://github.com/open-spaced-repetition/ts-fsrs) library, using its default parameters (90% target retention) with interval fuzzing. After revealing a card you choose **Again, Hard, Good or Easy**; each button shows when the word will come back. Words answered "Again" or still in short learning steps return later in the same session. Words marked "known" are not reviewed. The session size is set in Settings (default 30).

### Level suggestions

After each story you rate its difficulty. Ratings move a *suggested* level in small steps (Very easy +0.2, Easy +0.1, Normal 0, Hard −0.1, Very hard −0.3, on a scale where 1.0 is one HSK level). Only the last five ratings since the target was set count, and the suggestion never moves more than 0.5 from the target. Your target level changes only when you accept a suggestion on the Progress screen, and you can reset the suggestion or turn suggestions off in Settings.

## Content files

```text
public/content/
  manifest.json        list of published stories, newest first (generated, do not edit by hand)
  paths.json           themed learning paths
  stories/<id>.json    one file per story
```

The story format is defined in `src/schemas/story.schema.ts` (format version 1). Key rules:

- Each sentence is split into tokens (words and punctuation). Joining a sentence's tokens must give back the sentence exactly.
- Token pinyin uses tone marks and the **dictionary** tone, one syllable per character separated by spaces (`cān guǎn`). Tone changes in speech (一, 不, neutral tones) are explained in `pinyinNote` rather than written into the pinyin.
- HSK levels say where they come from: `list` (checked against an HSK word list), `estimate` (unverified) or `none` (not on the list).
- Sample content written by hand has `"isFixture": true` and is shown with a "Sample" label.

`npm run validate:content` checks every story against the schema and content rules (token alignment, pinyin syllable counts, story length, vocabulary links, three quiz questions). It also compares pinyin with the `pinyin-pro` library and prints any disagreements as notes for a person to review, since neither source is always right. `npm run update:manifest` rebuilds `manifest.json` from the story files.

## Local development

Requires Node.js 22 or later.

```bash
npm install
```

```bash
npm run dev
```

Then open the URL it prints (ends in `/Chinese-Reading-Companion/`).

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm test` | Unit and component tests (Vitest) |
| `npm run typecheck` | TypeScript checks |
| `npm run validate:content` | Validate stories, manifest and paths |
| `npm run update:manifest` | Rebuild `manifest.json` from the story files |
| `npm run build` | Production build into `dist/` |

`.env.example` lists the only local setting (`VITE_BASE_PATH`). Never put an API key in a `.env` file in this project.

## Deployment

`.github/workflows/deploy.yml` validates the content, builds the app and deploys it to GitHub Pages on every push to `main` that changes the app or content. It can also be run by hand (Actions → Deploy to GitHub Pages → Run workflow).

One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

`.github/workflows/ci.yml` runs type checks, tests, content validation and a build on every pull request.

URLs use `#/…` routes (for example `#/story/<id>`) so every screen can be refreshed or bookmarked on GitHub Pages.
