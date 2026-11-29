# Chinese Reading Companion

A mobile-first web app for learning to read Mandarin Chinese, starting around HSK 3. Each day it offers a short story (150–250 characters) with pinyin, an English translation, tappable words and characters, grammar notes and a short quiz. Saved words are reviewed with spaced repetition.

Live site: `https://flumm1ba3r.github.io/Chinese-Reading-Companion/`

## Setup checklist

Everything is built; these one-time steps make it live. Details for each are further down.

1. **Turn on GitHub Pages:** Settings → Pages → Build and deployment → Source: **GitHub Actions**. Then run Actions → *Deploy to GitHub Pages* → *Run workflow* (or push any change).
2. **Add the API key:** Settings → Secrets and variables → Actions → New repository secret `ANTHROPIC_API_KEY`.
3. **Test generation:** Actions → *Generate daily story* → *Run workflow* with **dry run** ticked, and read the result in the run summary. Then run it once without dry run.
4. **Schedule it:** create the cron-job.org job with a fine-grained token ([Daily story generation → Setup](#setup)).
5. **Optional:** set your time zone and level in `config/generation.json`.

Until the first story is generated, the app shows a hand-written sample story labelled "Sample".

## Reading a story

- **Views:** 汉字 (Chinese only), Pinyin (pinyin above each character), English, and Learn (each sentence with pinyin and its translation). The choice is remembered on this device.
- **Tap a word** for its meaning, its meaning in this story, an example sentence, its HSK level (with where that level comes from), and whether it is new. Words without a full entry show a short gloss.
- **Tap a character** inside the word panel for its readings, meanings, what it contributes to the word and common words containing it. Every character can be looked up, including those in names such as 小林: if the story has no entry of its own, the app shows the character's readings and meanings from the CC-CEDICT dictionary, with the reading used in the word first. Radicals, stroke order and etymology are not shown, because they are not reliably available yet.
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
- **Generation:** a GitHub Actions workflow calls the Anthropic API with a key stored as a repository secret. The key never reaches the browser or the repository.
- **Your progress:** stored locally in your browser, with export and import for backups.

```text
src/
  pages/           screens (Today, Explore, Paths, Story, Words, Review, Progress, Settings)
  components/      layout, bottom sheet, story text, word panel, quiz, rating …
  content/         loading and validating published JSON
  data/            IndexedDB store, FSRS scheduling, learning-data provider
  domain/          pinyin helpers, difficulty adaptation, progress stats
  schemas/         story/manifest schema and content checks (shared with the scripts)
scripts/           generation, validation, manifest and HSK-list scripts
config/            generation settings
public/content/    published stories, manifest and learning paths
.github/workflows/ ci.yml, deploy.yml, generate-daily-story.yml
```

## Your learning data

Everything personal stays in your browser, in IndexedDB: quiz answers, difficulty ratings, saved words, review history and settings. Nothing is sent to a server or written to this repository, and there are no accounts.

- **It does not sync.** Each browser on each device has its own data. To move it, use **Settings → Export backup** and then **Import backup** on the other device (importing replaces the data there, after a confirmation).
- **Back up now and then.** Clearing site data in the browser deletes it. The app asks the browser to keep its storage persistent, but browsers may still remove data under storage pressure. In a private window nothing is kept after closing; the app warns when storage is unavailable.
- **Reset:** Settings → Reset deletes everything after a confirmation.

### Vocabulary review (spaced repetition)

Saved words are scheduled with **FSRS** (Free Spaced Repetition Scheduler) through the maintained [`ts-fsrs`](https://github.com/open-spaced-repetition/ts-fsrs) library, using its default parameters (90% target retention) with interval fuzzing. After revealing a card you choose **Again, Hard, Good or Easy**; each button shows when the word will come back. Words answered "Again" or still in short learning steps return later in the same session. Words marked "known" are not reviewed. The session size is set in Settings (default 30).

### Level suggestions

After each story you rate its difficulty. Ratings move a *suggested* level in small steps (Very easy +0.2, Easy +0.1, Normal 0, Hard −0.1, Very hard −0.3, on a scale where 1.0 is one HSK level). Only the last five ratings since the target was set count, and the suggestion never moves more than 0.5 from the target. Your target level changes only when you accept a suggestion on the Progress screen, and you can reset the suggestion or turn suggestions off in Settings.

## Daily story generation

`.github/workflows/generate-daily-story.yml` runs `scripts/generate-daily-story.ts`, which:

1. Works out the date (today in the time zone from `config/generation.json`, or the date you give).
2. Stops without changes if that date already has a story (unless *regenerate* is set).
3. Picks a topic: it rotates through the topics (or your `preferredTopics`), avoiding the last few used, and continues the matching learning path.
4. Asks Claude (default model `claude-opus-5-5`, changeable with the repository variable `CLAUDE_MODEL`) for the story using a structured-output JSON schema, with the level guidance, recent stories to avoid, and earlier target words. If the API cannot compile the schema, the run switches to asking for the same JSON in the prompt; the reply is then checked against the same schema and rules.
5. Validates the result: the story schema, token segmentation (tokens must rebuild each sentence exactly), one pinyin syllable per character, 150–250 characters, no digits or Latin letters, vocabulary present in the text, three well-formed questions. HSK levels are taken from the word list, never from the model. Pinyin that disagrees with `pinyin-pro` is marked as uncertain in the app.
6. Retries up to three times, telling the model what was wrong, and fails without publishing anything if no attempt passes.
7. Writes `public/content/stories/<date>-<topic>.json`, updates `manifest.json` and the character dictionary, commits only if something changed, and deploys to GitHub Pages in the same run.

### Setup

1. **API key:** Settings → Secrets and variables → Actions → *New repository secret* named `ANTHROPIC_API_KEY`. It is passed only to the generation step and never reaches the website, the repository or the logs.
2. **Optional model:** a repository *variable* (not secret) `CLAUDE_MODEL`, e.g. `claude-sonnet-5-5` for lower cost.
3. **Test it:** Actions → *Generate daily story* → *Run workflow* with **dry run** ticked. The generated story and any warnings appear in the run summary; nothing is published. Then run it once without dry run and check the site.
4. **Schedule with cron-job.org** (the same pattern as the owner's other app):
   1. Create a fine-grained personal access token at https://github.com/settings/personal-access-tokens/new with **Repository access: only this repository** and the single permission **Actions: Read and write**. Give it an expiry date and note it in your calendar.
   2. At https://cron-job.org create a job that runs once a day (pick a time shortly after midnight in the time zone set in `config/generation.json`) and sends:
      - `POST https://api.github.com/repos/Flumm1ba3r/Chinese-Reading-Companion/actions/workflows/generate-daily-story.yml/dispatches`
      - body `{"ref":"main"}`
      - headers `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, `Content-Type: application/json`

      Keep the token only in cron-job.org's request headers. A test run should return **204**.
   3. Renew the token before it expires (create a new one, update the header in cron-job.org, then delete the old token). If daily stories stop appearing, an expired token is the most likely cause.
5. **Fallback:** the workflow also has a GitHub schedule at 05:41 UTC. Because an existing date is skipped, it only does something when the cron-job.org run did not happen. GitHub pauses schedules in repositories without activity for 60 days; the daily commits prevent that.

### Changing what is generated

Edit `config/generation.json` on GitHub:

- `targetLevel` – level of new stories, 1.0–6.0 (e.g. `3.2`). The app's Progress screen suggests a level from your ratings and links to this file; it cannot change it by itself, because the website has no write access to the repository.
- `preferredTopics` – e.g. `["food", "travel"]`; empty means all topics in rotation. Topic ids: `food`, `shopping`, `travel`, `work-study`, `family-friends`, `health-routine`, `hobbies`, `culture-social`, `problem-solving`.
- `timeZone` – IANA name such as `Europe/Berlin`; decides which date "today" is.

Choosing an existing story or topic happens in the app (Explore, Paths). *Requesting* a new story is only possible through the workflow (Actions → Run workflow, with an optional date and topic); the app never calls the Anthropic API and has no endpoint that can start a generation.

### Running it locally

```bash
ANTHROPIC_API_KEY=… npm run generate -- --dry-run --out generated/test.json
```

Options: `--date YYYY-MM-DD`, `--topic <id>`, `--regenerate`, `--dry-run --out <file>`. Never commit a key; `generated/` is git-ignored.

### HSK word list

`scripts/data/hsk-words.json` is derived from the MIT-licensed [Complete HSK Vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) dataset (licence in `scripts/data/HSK-WORDS-LICENSE.txt`), pinned to a commit. The app uses HSK 2.0 levels (1–6); words not on that list are shown as "Outside HSK list / level uncertain". Rebuild with `npm run build:hsk-data`.

### Character dictionary

`public/content/characters.json` holds readings and meanings for every character in the HSK lists and in every published story (about 3,000 characters, ~130 KB compressed, loaded only when a character is opened). It is derived from [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict) via the `cedict-json` package and is licensed **CC BY-SA 4.0**, like its source. The generator updates it with each new story; rebuild it by hand with `npm run build:characters`. `npm run validate:content` fails if a story character is missing from it.

## Content files

```text
public/content/
  manifest.json        list of published stories, newest first (generated, do not edit by hand)
  characters.json      character dictionary from CC-CEDICT (generated, CC BY-SA 4.0)
  paths.json           themed learning paths
  stories/<id>.json    one file per story
```

The story format is defined in `src/schemas/story.schema.ts` (format version 1). Key rules:

- Each sentence is split into tokens (words and punctuation). Joining a sentence's tokens must give back the sentence exactly.
- Token pinyin uses tone marks and the **dictionary** tone, one syllable per character separated by spaces (`cān guǎn`). Tone changes in speech (一, 不, neutral tones) are explained in `pinyinNote` rather than written into the pinyin.
- HSK levels say where they come from: `list` (checked against an HSK word list), `estimate` (unverified) or `none` (not on the list).
- Readings that could not be verified are flagged: `pinyinUncertain` on a token (disagrees with `pinyin-pro`) or on a vocabulary entry (disagrees with the HSK list, whose reading is kept in `listPinyin`). The app shows these as uncertain.
- Optional `audio` fields (story URL, per-sentence clips) are reserved for later; the app shows no audio controls until they exist.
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
| `npm run generate` | Generate a story (needs `ANTHROPIC_API_KEY`; see *Daily story generation*) |
| `npm run build:hsk-data` | Rebuild the HSK word list from the pinned dataset |
| `npm run build:characters` | Rebuild the character dictionary |
| `npm run build` | Production build into `dist/` |

`.env.example` lists the local settings (`VITE_BASE_PATH`, `VITE_REPOSITORY_URL`), both only needed for forks. Never put an API key in a `.env` file in this project.

## Testing and accessibility

- `npm test` runs about 120 tests: schema and content rules, content loading and error handling (missing files, broken JSON, wrong format, offline), routing, every screen, word and character panels, quiz and rating, IndexedDB storage with export/import/reset, FSRS scheduling, level suggestions, and the generator with a fake model (planning, validation, retries, skipping, dry runs).
- `src/test/a11y.test.tsx` runs axe-core on every screen and on the open word panel (structure, labels, ARIA). CI runs all of this on every pull request.
- Colour contrast needs a real browser. It was checked with axe-core in Chromium on every screen in light and dark mode; re-check after changing colours.
- Keyboard: a skip link, visible focus, every word is a button, the word panel keeps focus inside and returns it to the word on Escape, and review answers have keys (Space, 1–4).

## Deployment

`.github/workflows/deploy.yml` validates the content, builds the app and deploys it to GitHub Pages on every push to `main` that changes the app or content. It can also be run by hand (Actions → Deploy to GitHub Pages → Run workflow).

One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

`.github/workflows/ci.yml` runs type checks, tests, content validation and a build on every pull request.

URLs use `#/…` routes (for example `#/story/<id>`) so every screen can be refreshed or bookmarked on GitHub Pages.

## Security and privacy

- The Anthropic key exists only as a GitHub Actions secret, passed to the single generation step. The website contains no keys or tokens (the build is checked for them), and it never calls the Anthropic API.
- The cron-job.org token is a fine-grained token limited to this repository with only *Actions: Read and write*. It can start workflows but cannot change code or read secrets, and it is stored only in cron-job.org.
- There is no server and no public endpoint that accepts generation requests or prompts. Workflow inputs are validated (date format, a fixed list of topics) and passed to the script as environment variables.
- Workflows have read-only permissions by default; only the generation job can write repository contents, and only the deploy job can publish Pages.
- Personal learning data never leaves the browser except in backup files you export yourself.

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| Deploy fails with "Ensure GitHub Pages has been enabled" | Pages is not switched on: Settings → Pages → Source: GitHub Actions, then re-run the deploy. |
| No new story today | Check Actions → *Generate daily story*. No run at all: the cron-job.org token expired or the job is disabled (its history shows the HTTP status; 401/403 = token problem). The 05:41 UTC fallback still runs. |
| Generation run fails with "ANTHROPIC_API_KEY is not set" or "the API key was rejected" | Add or replace the repository secret. |
| Generation fails with "The compiled grammar is too large" | Fixed: the schema was simplified, and the run now switches to JSON in the prompt if the API still rejects it. |
| Generation fails after three attempts | The run log lists what each attempt got wrong. Run it again; if it keeps failing, try another topic or check the model variable. Nothing is published from a failed run. |
| Story shows "This content is damaged" | A story file does not match the format. Run `npm run validate:content` to see which and why. |
| The site shows an old version | Reload; content is revalidated on every visit. A deploy takes a minute or two after a run. |
| Progress is missing on another device | Expected: data stays in each browser. Export a backup and import it there. |
| "This browser is not allowing the app to store data" | Private browsing or blocked site data. Use a normal window, or export a backup before closing. |
