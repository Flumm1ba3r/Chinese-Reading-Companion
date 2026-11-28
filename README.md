# Chinese Reading Companion

A mobile-first web app for learning to read Mandarin Chinese, starting around HSK 3. Each day it offers a short story (150–250 characters) with pinyin, an English translation, tappable words and characters, grammar notes and a short quiz. Saved words are reviewed with spaced repetition.

Live site: `https://flumm1ba3r.github.io/Chinese-Reading-Companion/`

> **Status:** Phase 2 of 6 (foundation). Stories can be browsed and read; word explanations, quizzes, vocabulary review and AI generation arrive in later phases. The only story published so far is a hand-written sample, labelled "Sample" in the app.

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
