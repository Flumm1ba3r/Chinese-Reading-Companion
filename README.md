# Chinese Reading Companion

A mobile-first web app for learning to read Mandarin Chinese, starting around HSK 3. Whenever you want, it gives you a new short story (150–250 characters) with pinyin, an English translation, tappable words and characters, grammar notes and a short quiz. Saved words are reviewed with spaced repetition.

Live site: `https://flumm1ba3r.github.io/Chinese-Reading-Companion/`

## Setup checklist

Everything is built; these one-time steps make it live. Details for each are further down.

1. **Turn on GitHub Pages:** Settings → Pages → Build and deployment → Source: **GitHub Actions**. Then run Actions → *Deploy to GitHub Pages* → *Run workflow* (or push any change).
2. **Add the API key:** Settings → Secrets and variables → Actions → New repository secret `ANTHROPIC_API_KEY`.
3. **Test generation:** Actions → *Generate new story* → *Run workflow* with **dry run** ticked, and read the result in the run summary. Then use the app's **Generate a new story** button for real stories.
4. **Optional:** set your time zone and level in `config/generation.json`.

Until the first story is generated, the app shows a hand-written sample story labelled "Sample".

## Reading a story

- **Views:** 汉字 (Chinese only), Pinyin (pinyin above each character), English, and Learn (each sentence with pinyin and its translation). The choice is remembered on this device.
- **Tap a word** for its meaning, its meaning in this story, an example sentence, its HSK level (with where that level comes from), and whether it is new. Words without a full entry show a short gloss.
- **Tap a character** inside the word panel for its readings, meanings, what it contributes to the word and common words containing it. Every character can be looked up, including those in names such as 小林: if the story has no entry of its own, the app shows the character's readings and meanings from the CC-CEDICT dictionary, with the reading used in the word first. Radicals, stroke order and etymology are not shown, because they are not reliably available yet.
- **Pronunciation:** pinyin always shows the dictionary tone. Tone changes in speech (不 before a fourth tone, two third tones in a row, and the notes written into the story for 一 and neutral tones) are explained in the word panel. Readings that could not be verified are marked.
- **Grammar, quiz and rating:** up to two grammar points with examples, three comprehension questions answered once each with an explanation, then a five-step difficulty rating (Very easy to Very hard).

## How it works

```text
"Generate a new story" ──▶ GitHub: Run workflow ──▶ generate story ──▶ commits public/content/stories/*.json
   (button in the app)       (you, signed in)    (ANTHROPIC_API_KEY)   └─▶ deploys to GitHub Pages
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
  data/            IndexedDB store, review scheduling, learning-data provider
  domain/          pinyin helpers, difficulty adaptation, progress stats
  schemas/         story/manifest schema and content checks (shared with the scripts)
scripts/           generation, validation, manifest and HSK-list scripts
config/            generation settings
public/content/    published stories, manifest and learning paths
.github/workflows/ ci.yml, deploy.yml, generate-story.yml
```

## Your learning data

Everything personal stays in your browser, in IndexedDB: quiz answers, difficulty ratings, saved words, review history and settings. Nothing is sent to a server or written to this repository, and there are no accounts.

- **It does not sync.** Each browser on each device has its own data. To move it, use **Settings → Export backup** and then **Import backup** on the other device (importing replaces the data there, after a confirmation).
- **Back up now and then.** Clearing site data in the browser deletes it. The app asks the browser to keep its storage persistent, but browsers may still remove data under storage pressure. In a private window nothing is kept after closing; the app warns when storage is unavailable.
- **Reset:** Settings → Reset deletes everything after a confirmation.

### Vocabulary review (spaced repetition)

Saved words are scheduled in whole days with simple rules (`src/data/srs.ts`). After revealing a card you choose **Again, Hard, Good or Easy**; each button shows when the word comes back:

| Grade | Next interval |
|---|---|
| Easy | doubles (1 → 2 → 4 → 8 → 16 days …, at most 1 year) |
| Good | stays the same |
| Hard | halves (at least 1 day) |
| Again | resets: the word goes to the end of today's review, then starts again at 1 day |

New words get 1 day for Hard, Good or Easy. A word is due from the start of its day (local time). Words marked "known" are not reviewed. Cards saved under the earlier FSRS scheduler keep their interval and due date. The session size is set in Settings (default 30).

### Level suggestions

After each story you rate its difficulty. Ratings move a *suggested* level in small steps (Very easy +0.2, Easy +0.1, Normal 0, Hard −0.1, Very hard −0.3, on a scale where 1.0 is one HSK level). Only the last five ratings since the target was set count, and the suggestion never moves more than 0.5 from the target. Your target level changes only when you accept a suggestion on the Progress screen, and you can reset the suggestion or turn suggestions off in Settings.

## Generating stories

Stories are made on demand, so none is lost on days you don't read: every story stays available under Explore and in its learning path, and the Today screen suggests your newest unread story and lists the other unread ones.

**To get a new story:** press **Generate a new story** on the Today screen. It opens the workflow page on GitHub; press **Run workflow** there (you can choose a topic and an HSK level for this one story, or leave both empty: automatic topic, level from `config/generation.json`). About 3–5 minutes later the app shows "Your new story is ready" with a link; it checks for the story by itself while the page is open. You can generate as many stories as you like, several per day included.

*Why the extra step on GitHub?* The website is static and public, so it cannot hold a GitHub token or the Anthropic key: anyone could read them from the page. Starting the workflow therefore happens on GitHub, where you are signed in. The app never calls the Anthropic API and has no endpoint that can start a generation.

### What a run does

`.github/workflows/generate-story.yml` runs `scripts/generate-story.ts`, which:

1. Dates the story today (in the time zone from `config/generation.json`).
2. Picks a topic at random (unless you chose one) from all topics or your `preferredTopics`, avoiding the last few used, and continues the matching learning path. It also picks a concrete starting situation for that topic (for example "locking the keys inside the flat"; lists in `scripts/lib/scenarios.ts`), avoiding situations used recently, and gives the model short summaries of recent stories so plots are not repeated. Dry runs are not recorded, so they do not count as recent.
3. Asks Claude (default model `claude-opus-5-5`, changeable with the repository variable `CLAUDE_MODEL`) for the story using a structured-output JSON schema, with the level guidance, recent stories to avoid, and earlier target words. If the API cannot compile the schema, the run switches to asking for the same JSON in the prompt; the reply is then checked against the same schema and rules.
4. Validates the result: the story schema, token segmentation (tokens must rebuild each sentence exactly), one pinyin syllable per character, 170–320 characters (220–260 requested; under 200 gives a warning), balanced quotation marks, no digits or Latin letters, vocabulary present in the text, three well-formed questions. HSK levels are taken from the word list, never from the model. Pinyin that disagrees with `pinyin-pro` or the HSK list is marked as uncertain in the app. Vocabulary pinyin written without syllable spaces is re-spaced from the story, the HSK list or CC-CEDICT instead of failing the attempt. Where the model wrote the spoken tone of 一 (一个 yí ge), the dictionary tone yī is restored and a note on the spoken tone is added, so every story follows the same convention. Readings that CC-CEDICT lists for the word, neutral tones included (晚上 wǎn shang), are not reported as warnings; other differences still are. **Level check:** words more than one level above the target (HSK 2.0 levels; for words only on the HSK 3.0 list, that level) are counted. A title with such a word (龙舟 at HSK 3) or more than 5 of them in the text sends the story back for a rewrite; on the last attempt it is kept with a warning instead, so a run never ends without a story for this reason alone. Words on neither list (河边, 很多) are not judged.
5. Retries up to three times, telling the model what was wrong, and fails without publishing anything if no attempt passes.
6. Writes `public/content/stories/<date>-<topic>.json` (with `-2`, `-3` … for further stories on the same topic that day), updates `manifest.json` and the character dictionary, commits, and deploys to GitHub Pages in the same run.

### Setup

1. **API key:** Settings → Secrets and variables → Actions → *New repository secret* named `ANTHROPIC_API_KEY`. It is passed only to the generation step and never reaches the website, the repository or the logs.
2. **Optional model:** a repository *variable* (not secret) `CLAUDE_MODEL` (Settings → Secrets and variables → Actions → *Variables*). See *Choosing a model* below.
3. **Test it:** Actions → *Generate new story* → *Run workflow* with **dry run** ticked. The generated story and any warnings appear in the run summary; nothing is published.

### Choosing a model

| `CLAUDE_MODEL` | Rough cost per story* | Notes |
| --- | --- | --- |
| `claude-opus-5-5` (default) | ~$0.40–0.70 | Most capable; best for natural writing and accurate explanations. |
| `claude-sonnet-5-5` | ~$0.20–0.35 | Good middle ground. |
| `claude-haiku-5-5` | ~$0.01–0.02 | Very cheap; check a few stories yourself (dry run) before relying on it. No automatic retry on another model if it declines a request. |

\* Estimated from a story of ~4,000 input and ~20,000–30,000 output tokens (the story, pinyin, glosses and explanations, plus the model's reasoning) at list prices for prompts under 100K tokens; a run that needs retries costs up to three times as much. Exact usage is printed in each run's log ("input=… output=… tokens").

The automatic checks apply to every model, but they check **structure, not meaning**: segmentation, pinyin syllable counts, HSK levels (taken from the word list), pinyin cross-checks, story length and the quiz format. Structural mistakes cause a retry instead of a broken story. Mistakes in meaning are **not** caught and can be published: unnatural Chinese, a wrong translation or gloss, a misleading grammar explanation, or a quiz whose marked answer is wrong. Every model can make these; cheaper models make them more often. Read new stories with that in mind, and compare models with a few dry runs before settling on one.

### Changing what is generated

Edit `config/generation.json` on GitHub:

- `targetLevel` – level of new stories, 1.0–6.0 (e.g. `3.2`). The app's Progress screen suggests a level from your ratings and links to this file; it cannot change it by itself, because the website has no write access to the repository. To try a different level for a single story, pick it in the **level** field of *Run workflow* instead; the file is not changed.
- `preferredTopics` – e.g. `["food", "travel"]`; empty means all topics in rotation. Topic ids: `food`, `shopping`, `travel`, `work-study`, `family-friends`, `health-routine`, `hobbies`, `culture-social`, `problem-solving`.
- `timeZone` – IANA name such as `Europe/Berlin`; decides which date a new story gets.

### Running it locally

```bash
ANTHROPIC_API_KEY=… npm run generate -- --dry-run --out generated/test.json
```

Options: `--topic <id>`, `--dry-run --out <file>` (and `--date YYYY-MM-DD` for testing). Never commit a key; `generated/` is git-ignored.

### HSK word list

`scripts/data/hsk-words.json` is derived from the MIT-licensed [Complete HSK Vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) dataset (licence in `scripts/data/HSK-WORDS-LICENSE.txt`), pinned to a commit. The app uses HSK 2.0 levels (1–6); words not on that list are shown as "Outside HSK list / level uncertain". Rebuild with `npm run build:hsk-data`.

### App icon

The home-screen icon (读, "to read") is rendered from the [Ma Shan Zheng](https://fonts.google.com/specimen/Ma+Shan+Zheng) brush font (SIL Open Font License 1.1) into the PNGs in `public/icons/`; the font itself is not shipped. `public/manifest.webmanifest` and the `apple-touch-icon` link in `index.html` make "Add to Home Screen" use it and open the app full screen.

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
| `npm run generate` | Generate a story (needs `ANTHROPIC_API_KEY`; see *Generating stories*) |
| `npm run build:hsk-data` | Rebuild the HSK word list from the pinned dataset |
| `npm run build:characters` | Rebuild the character dictionary |
| `npm run build` | Production build into `dist/` |

`.env.example` lists the local settings (`VITE_BASE_PATH`, `VITE_REPOSITORY_URL`), both only needed for forks. Never put an API key in a `.env` file in this project.

## Testing and accessibility

- `npm test` runs about 120 tests: schema and content rules, content loading and error handling (missing files, broken JSON, wrong format, offline), routing, every screen, word and character panels, quiz and rating, IndexedDB storage with export/import/reset, review scheduling, level suggestions, and the generator with a fake model (planning, validation, retries, skipping, dry runs).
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
- Stories are started from GitHub's own workflow page by the signed-in owner; no GitHub token exists outside GitHub.
- There is no server and no public endpoint that accepts generation requests or prompts. Workflow inputs are validated (a fixed list of topics) and passed to the script as environment variables.
- Workflows have read-only permissions by default; only the generation job can write repository contents, and only the deploy job can publish Pages.
- Personal learning data never leaves the browser except in backup files you export yourself.

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| Deploy fails with "Ensure GitHub Pages has been enabled" | Pages is not switched on: Settings → Pages → Source: GitHub Actions, then re-run the deploy. |
| "Waiting for your new story" never finishes | Check Actions → *Generate new story*: if there is no run, *Run workflow* was not pressed on GitHub; if the run failed, its log says why. The app stops waiting after 20 minutes. |
| Generation run fails with "ANTHROPIC_API_KEY is not set" or "the API key was rejected" | Add or replace the repository secret. |
| Generation fails with "The compiled grammar is too large" | Fixed: the schema was simplified, and the run switches to JSON in the prompt if the API still rejects it. |
| Generation fails after three attempts | The run log lists what each attempt got wrong. Run it again; if it keeps failing, try another topic or check the model variable. Nothing is published from a failed run. |
| Story shows "This content is damaged" | A story file does not match the format. Run `npm run validate:content` to see which and why. |
| The site shows an old version | Reload; content is revalidated on every visit. A deploy takes a minute or two after a run. |
| Progress is missing on another device | Expected: data stays in each browser. Export a backup and import it there. |
| "This browser is not allowing the app to store data" | Private browsing or blocked site data. Use a normal window, or export a backup before closing. |
