# Claude Code Implementation Brief — Chinese Reading & Learning Companion

## 1. Your role

Act as a senior full-stack engineer and learning-product designer. Build a polished, reliable, mobile-first Mandarin Chinese reading and vocabulary-learning web app.

Work directly in the repository. First inspect the existing repository structure, configuration, GitHub Actions workflows, deployment setup, and any existing conventions. Preserve working patterns where possible. Do not replace working infrastructure or introduce services without a clear requirement.

The user has an existing GitHub-based application that:
- stores the Anthropic API key in GitHub Secrets;
- uses GitHub Actions to run the AI-related work;
- uses cron-job.org to invoke the workflow;
- publishes the frontend through GitHub Pages.

Reuse that pattern. Do not introduce Vercel, Supabase, Cloudflare, Firebase, a hosted database, or another hosting/backend provider.

## 2. Product goal

Create a personal Mandarin reading companion for a learner starting around HSK 3. The app should provide a small, engaging Chinese story each day and turn it into a complete, structured learning session.

The learner should be able to:
- read a natural, level-appropriate Simplified Chinese story;
- see pinyin and English meaning;
- tap words and individual characters for explanations;
- learn useful vocabulary and grammar in context;
- answer comprehension questions;
- rate the difficulty;
- review vocabulary using spaced repetition;
- track progress over time;
- choose topics and follow themed learning paths.

The experience should be visual, clear, practical, and easy to use on a phone or desktop. Avoid a cluttered dashboard or an academic textbook feel.

## 3. Required architecture

### 3.1 Hosting and deployment

- Public GitHub repository.
- Static frontend hosted on GitHub Pages.
- Use the repository's existing framework and deployment conventions if they are sound.
- If no framework exists, use React + TypeScript + Vite.
- Use GitHub Actions to build and deploy the frontend to GitHub Pages.
- Configure the correct Vite base path for a GitHub Pages project site.
- Do not require a runtime server for the frontend.

### 3.2 AI story generation

The Anthropic API key must never be included in frontend code, committed files, generated client bundles, or public JSON.

- Store `ANTHROPIC_API_KEY` as a GitHub Actions repository secret.
- Call Anthropic only from a GitHub Actions workflow or a script executed by that workflow.
- Use the existing cron-job.org integration pattern to trigger the workflow.
- Inspect the repository's existing workflow and cron-trigger arrangement before implementing. Reuse its trigger mechanism and secret-handling pattern wherever possible.
- Do not invent a new trigger mechanism if an existing working one is present.
- If the repository is new and no trigger configuration exists, implement a workflow that supports `workflow_dispatch` and a scheduled fallback. Document the exact secure configuration needed for cron-job.org to invoke it. Any GitHub token needed by cron-job.org must be stored in cron-job.org's protected configuration, never in frontend code or a public file, and must have the narrowest permissions available.
- Do not place privileged GitHub tokens in browser JavaScript or expose them through a public endpoint.
- The workflow should call a Node/TypeScript generation script, validate the returned content, and publish the resulting JSON data into the repository.
- The workflow should commit generated content only when it has changed.
- Use concurrency controls to prevent overlapping generation runs.
- Set explicit workflow permissions. Grant only the minimum permissions required to read repository content and commit generated story data.
- Never print secrets or full authorization headers in logs.

### 3.3 Publishing and reading content

Use static JSON content files committed by the workflow, for example:

```text
public/
  content/
    stories/
      2026-01-01.json
      2026-01-02.json
    manifest.json
```

The exact structure may be improved if the repository already has a suitable convention.

- The frontend fetches published JSON from the GitHub Pages site.
- The frontend must not call Anthropic directly.
- The daily story should be available after the generation workflow completes and the GitHub Pages deployment publishes the updated files.
- Include a manifest/index so the app can discover available stories and display the latest story.
- Handle missing, malformed, or unavailable content gracefully.
- Do not store private user learning progress in the public repository.

### 3.4 Learning data and privacy

For the first version:
- Store personal learning state locally in the browser using IndexedDB. Use a small, well-maintained library if helpful; otherwise use a clear abstraction around IndexedDB.
- Local state includes saved vocabulary, review scheduling data, difficulty ratings, completed stories, quiz results, settings, and progress.
- Provide JSON export and import so the learner can back up or move their data.
- Explain in the UI that local data belongs to that browser/device and does not automatically synchronize across devices.
- Do not commit personal progress, user-entered private notes, or personal data to the public repository.
- Do not add accounts or authentication in this version.

### 3.5 Custom topics and on-demand generation

The static GitHub Pages app has no secure server endpoint. Do not attempt to call Anthropic directly from the browser, and do not embed a GitHub token in the frontend.

For the initial release:
- Support selecting from available daily stories, topic categories, and curated themed learning paths.
- Allow the learner to choose a topic preference for future scheduled story generation only if it can be done without exposing credentials or creating a public write endpoint.
- Do not promise instant custom story generation from the app unless a secure mechanism already exists in the repository and can be reused safely.
- Keep the content-generation script modular so that a future secure generation trigger can be added without redesigning the learning interface.
- Clearly distinguish “choose an existing story/topic” from “request a newly generated story”.

## 4. Technology and code quality

- Prefer the repository's existing stack if it is appropriate.
- If starting from scratch: React, TypeScript, Vite, and Tailwind CSS.
- Use reusable components and a clear separation between UI, domain logic, content loading, persistence, and generation scripts.
- Validate all generated JSON with a runtime schema (for example, Zod).
- Include meaningful error states, loading states, empty states, and accessible controls.
- Ensure keyboard navigation, readable typography, sufficient contrast, and responsive layouts.
- Avoid unnecessary dependencies and overengineering.
- Do not use mock data as if it were real generated content. Clearly label any development fixtures.
- Include tests for schema validation, content loading, vocabulary review scheduling, and key learning interactions.
- Add useful README documentation and a `.env.example` only for non-secret local configuration. Never put a real API key in `.env.example`.

## 5. Learning experience and features

### 5.1 Daily story

Each story should be approximately 150–250 Chinese characters, suitable for a 10–15 minute learning session.

The story should:
- use Simplified Chinese;
- be written in natural, contemporary Mandarin;
- start around HSK 3 difficulty;
- introduce a small number of new words and characters without overwhelming the learner;
- use a coherent situation, plot, or practical scenario;
- avoid unnatural sentences written only to include vocabulary;
- have a clear title, topic, level estimate, estimated reading time, and publication date.

Topics should cover useful everyday contexts, such as:
- restaurants, cooking, food, and shopping;
- travel and transport;
- work and study;
- family and friends;
- health and daily routines;
- hobbies and entertainment;
- culture and social situations;
- practical problem-solving.

Do not make every story about the same generic situations. Track recently used topics and avoid repetitive content.

### 5.2 Story reading interface

- Display Chinese text clearly, with appropriate line spacing and font sizing.
- Make words selectable/clickable without making the story difficult to read.
- Clicking a word opens its vocabulary explanation.
- Clicking an individual character opens its character explanation.
- If word segmentation is uncertain, prefer a safe fallback rather than assigning an incorrect explanation.
- Include a clear way to close the explanation panel and return to reading.
- On mobile, use a bottom sheet or similarly usable interaction.

### 5.3 Vocabulary explanations

For each target word, provide:
- Simplified Chinese;
- pinyin with tone marks;
- concise English meaning;
- part of speech where useful;
- meaning in the context of the story;
- one short example sentence in Chinese;
- pinyin and English translation for that example;
- HSK level or an explicit “outside HSK list / level uncertain” marker;
- whether it is new, previously introduced, or review vocabulary.

Allow the learner to:
- save a word;
- mark it as known;
- mark it for review;
- view it later in the vocabulary collection.

Keep explanations concise and learner-friendly.

### 5.4 Character explanations

When a learner taps an individual character, show:
- character;
- pinyin and tone;
- core meaning(s);
- a short explanation of how it contributes to the clicked word, where applicable;
- common words containing the character;
- radical/component information only when reliable;
- stroke count or stroke-order resource only when reliable.

Do not fabricate etymology, radical analysis, stroke order, or historical explanations. If a detail is uncertain or unavailable, omit it or label it clearly.

### 5.5 Pinyin view

Provide a separate pinyin view for the entire story.

Requirements:
- Use standard Hanyu Pinyin with tone marks.
- Keep punctuation and sentence alignment clear.
- Align pinyin to the corresponding Chinese text as accurately as practical.
- Handle neutral tones and common tone-sandhi cases appropriately.
- Do not mechanically change the underlying dictionary tone of a word when explaining tone sandhi.
- Support polyphonic characters by using word and sentence context.
- If pronunciation is ambiguous, flag it rather than inventing certainty.

### 5.6 English translation

Provide a natural English translation of the story. It should preserve meaning and context rather than translate word-for-word unnaturally.

The learner should be able to switch between:
- Chinese;
- pinyin;
- English;
- a combined learning view, if it can be presented without clutter.

### 5.7 Comprehension questions

Each story should include three comprehension questions:
- preferably in Chinese at an appropriate level;
- with clear answer choices or concise responses;
- with correct answers and short explanations;
- designed to check understanding rather than trick the learner.

Record results locally and show the learner their performance.

### 5.8 Difficulty feedback and adaptation

After completing a story, ask the learner to rate its difficulty:
- Very Easy / Easy
- Normal
- Hard
- Very Hard

Use the feedback to adjust future story complexity:
- Very Easy: increase difficulty modestly.
- Easy: increase slightly.
- Normal: maintain the current level.
- Hard: reduce slightly.
- Very Hard: reduce more noticeably.

Adapt vocabulary density, sentence length, grammar complexity, and the proportion of unfamiliar words. Avoid large jumps in difficulty from one story to the next.

Store the feedback locally. Do not silently change the learner's selected target level; make adaptation understandable and allow the learner to reset it.

### 5.9 Vocabulary collection and spaced repetition

Create a vocabulary area containing saved and learned words.

Implement spaced repetition:
- Prefer a well-maintained FSRS implementation if it is compatible with the project and can be used reliably.
- Otherwise implement a clearly documented SM-2-based scheduler.
- Do not invent a proprietary scheduling algorithm and describe it as FSRS.
- Provide review actions such as Again, Hard, Good, and Easy.
- Show due cards and a manageable daily review session.
- Store review history and scheduling state locally.
- Make it possible to browse, search, filter, and remove vocabulary.

### 5.10 Grammar explanations

Each story may introduce one or two useful grammar points when appropriate.

For each point:
- explain the pattern in simple English;
- show the relevant Chinese example from the story;
- provide pinyin and translation;
- explain when it is commonly used;
- include one additional short example.

Do not force grammar explanations into a story if there is no useful point to teach.

### 5.11 Themed learning paths

Create curated topic paths that group stories into a coherent sequence, for example:
- At the restaurant;
- Everyday life;
- Travel in China;
- Work and study;
- Shopping and services.

A path should show:
- its theme and short description;
- available stories in sequence;
- completion progress;
- vocabulary introduced across the path.

The learner should also be able to explore stories outside a path.

### 5.12 Progress dashboard

Show useful, non-gamified progress:
- stories completed;
- current reading level / target level;
- vocabulary saved and learned;
- words due for review;
- quiz accuracy;
- recent difficulty feedback;
- learning activity over time.

Avoid excessive badges, streak pressure, or decorative metrics that do not help learning.

### 5.13 Future audio readiness

Do not make audio a blocker for the first release. Structure the story data so that audio can be added later:
- optional audio URL fields;
- optional sentence-level audio metadata;
- no fake audio controls if no audio exists.

## 6. Content generation requirements

Create a dedicated generation script, for example:

```text
scripts/
  generate-daily-story.ts
  validate-story.ts
src/
  schemas/
    story.schema.ts
```

The generation process must:
1. Determine the target publication date and configured learning level.
2. Read recent story metadata to avoid repetitive topics and plots.
3. Build a prompt with the required output schema and learning constraints.
4. Call the Anthropic API using `ANTHROPIC_API_KEY` from the workflow environment.
5. Parse the response robustly.
6. Validate it against the runtime schema.
7. Validate basic content rules, including required fields, story length, target language, and question/answer structure.
8. Retry a limited number of times if the output is invalid, with useful non-secret logs.
9. Save the validated story JSON to the content directory.
10. Update the content manifest.
11. Exit safely if a story for the target date already exists, unless an explicit regeneration option is supplied.
12. Commit and publish only changed generated files.

Use a structured response format where supported. Do not rely on brittle extraction of JSON from arbitrary prose.

### 6.1 Suggested story JSON shape

Design a versioned schema. The following is illustrative; improve it if necessary while keeping the content easy for the frontend to consume.

```json
{
  "schemaVersion": 1,
  "id": "2026-01-01-restaurant",
  "date": "2026-01-01",
  "title": "在餐馆点菜",
  "topic": "food",
  "estimatedLevel": "HSK 3",
  "targetLevel": "HSK 3",
  "estimatedReadingMinutes": 10,
  "chineseText": "……",
  "sentences": [
    {
      "chinese": "……",
      "pinyin": "……",
      "english": "……",
      "tokens": [
        {
          "text": "……",
          "pinyin": "……",
          "meaning": "……",
          "startIndex": 0,
          "endIndex": 1,
          "isTargetVocabulary": true
        }
      ]
    }
  ],
  "fullPinyin": "……",
  "englishTranslation": "……",
  "vocabulary": [
    {
      "word": "……",
      "pinyin": "……",
      "meaning": "……",
      "partOfSpeech": "verb",
      "contextMeaning": "……",
      "hskLevel": "HSK 3",
      "isNew": true,
      "example": {
        "chinese": "……",
        "pinyin": "……",
        "english": "……"
      }
    }
  ],
  "characters": [
    {
      "character": "……",
      "pinyin": ["……"],
      "meanings": ["……"],
      "commonWords": []
    }
  ],
  "grammar": [],
  "questions": [
    {
      "question": "……",
      "options": ["……", "……", "……"],
      "correctAnswerIndex": 0,
      "explanation": "……"
    }
  ],
  "generationMetadata": {
    "model": "……",
    "generatedAt": "……"
  }
}
```

Important:
- Do not require the model to produce fabricated character etymology or stroke-order details.
- Ensure token offsets are measured consistently (for example, JavaScript UTF-16 indices) and validate them. If reliable offsets cannot be guaranteed, use sentence-level token arrays without offsets.
- Ensure pinyin and token alignment are checked. If the model output cannot be validated reliably, prefer a simpler robust representation over incorrect clickable segmentation.
- Keep generation metadata free of secrets.

## 7. GitHub Actions workflow

Create or adapt a workflow such as `.github/workflows/generate-daily-story.yml`.

Requirements:
- Support the same cron-job.org trigger pattern used by the user's existing application.
- Support manual `workflow_dispatch` for testing and recovery.
- Optionally include a GitHub schedule as a fallback, but avoid duplicate daily generation if cron-job.org already handles the schedule.
- Accept safe, validated inputs where appropriate, such as target date or regeneration flag.
- Run on a supported Node.js LTS version.
- Install dependencies with the repository's lockfile and use reproducible installs.
- Pass `ANTHROPIC_API_KEY` through the workflow environment only to the generation step.
- Set least-privilege workflow permissions.
- Use concurrency to avoid duplicate runs.
- Validate before writing files.
- Commit generated content only if there are changes.
- Trigger or rely on the existing GitHub Pages deployment process to publish the new JSON.
- Never expose the secret in logs or artifacts.

Do not assume cron-job.org can call `workflow_dispatch` without authentication. Inspect the user's existing setup and document the actual trigger configuration. If a fine-grained GitHub token is required by cron-job.org, scope it narrowly to the target repository and required Actions permission, store it only in cron-job.org's protected header/credential configuration, and document its rotation. Never put it in the public app.

## 8. User interface structure

Suggested navigation:
1. Today
2. Explore
3. Learning Paths
4. Vocabulary
5. Review
6. Progress
7. Settings

Suggested Today screen:
- latest story card;
- title, topic, level, estimated time;
- “Start reading” action;
- small summary of review words due;
- recent progress.

Suggested story screen:
- title and metadata;
- view switcher for Chinese / Pinyin / English / Learning view;
- interactive story text;
- word/character explanation panel;
- grammar section;
- comprehension quiz;
- completion and difficulty rating.

Suggested vocabulary screen:
- searchable vocabulary list;
- status and review filters;
- word detail view;
- edit/remove controls.

Suggested settings:
- target HSK level;
- display preferences;
- adaptation enabled/disabled;
- export data;
- import data;
- reset local learning data with confirmation.

## 9. Implementation approach

Do not attempt to build everything in one unverified pass. Work in phases, but keep the end-to-end architecture coherent.

### Phase 1 — Inspect and plan
- Inspect repository, current app patterns, workflows, GitHub Pages setup, and cron-job.org trigger assumptions documented in the repo.
- Identify what can be reused.
- Provide a concise implementation plan and list any genuine blockers.
- Do not ask the user to repeat information already present in the repository.

### Phase 2 — Foundation
- Set up or adapt the frontend.
- Configure GitHub Pages deployment.
- Create the story schema and sample development fixture.
- Implement content manifest loading and story display.
- Add responsive navigation and basic styling.

### Phase 3 — Learning interactions
- Implement word and character explanation panels.
- Implement Chinese, pinyin, English, and combined views.
- Implement comprehension questions and completion state.
- Implement difficulty feedback.

### Phase 4 — Local learning data
- Implement IndexedDB persistence.
- Implement vocabulary collection and spaced repetition.
- Implement export/import.
- Implement progress dashboard.

### Phase 5 — AI generation pipeline
- Implement the generation script and validation.
- Implement/adapt the GitHub Actions workflow.
- Reuse the existing cron-job.org trigger pattern.
- Test the workflow with a non-production test story before enabling regular generation.
- Verify the generated JSON is published and loaded by GitHub Pages.

### Phase 6 — Quality and documentation
- Add tests and accessibility checks.
- Test desktop and mobile layouts.
- Test missing content, invalid JSON, network errors, and empty local state.
- Update README with setup, local development, deployment, generation, cron trigger, secrets, backup/restore, and troubleshooting.

## 10. Acceptance criteria

The first complete release is acceptable when:

1. The app deploys successfully to GitHub Pages.
2. The frontend contains no Anthropic key or privileged GitHub token.
3. The GitHub Actions workflow reads the Anthropic key from GitHub Secrets.
4. cron-job.org can invoke the workflow using the same secure pattern as the user's existing app.
5. The workflow generates a valid story, validates it, updates the manifest, and publishes it.
6. The website can discover and display the latest published story.
7. The learner can switch between Chinese, pinyin, and English.
8. The learner can tap target vocabulary and characters for explanations.
9. The learner can complete comprehension questions and rate difficulty.
10. Vocabulary can be saved and reviewed using a real, documented spaced-repetition algorithm.
11. Learning progress persists locally across browser sessions.
12. Learning data can be exported and imported.
13. The app clearly explains that local progress does not automatically sync between devices.
14. No personal learning progress is written into the public repository.
15. The UI is responsive, accessible, and usable on mobile.
16. Documentation explains the architecture and how to operate it without requiring Vercel, Supabase, Cloudflare, or any additional hosting provider.

## 11. Important engineering constraints

- Do not expose API keys or GitHub credentials.
- Do not create a browser-to-Anthropic integration.
- Do not create a public endpoint that accepts arbitrary workflow triggers or arbitrary generation prompts.
- Do not store private user progress in the public repository.
- Do not silently introduce a database, authentication provider, or hosting service.
- Do not overcomplicate the initial release with multi-user functionality.
- Do not fabricate linguistic facts to fill schema fields.
- Do not treat AI-generated pinyin, segmentation, HSK labels, or character information as infallible. Validate where practical and make uncertainty visible.
- Prefer a smaller reliable feature over a larger inaccurate one.

## 12. How to work with the user

- Explain technical decisions in plain language.
- Make changes directly in the repository.
- Before changing existing workflows or deployment configuration, inspect and explain what will be reused or modified.
- Do not replace existing working GitHub Actions/cron-job.org conventions without a concrete reason.
- After each phase, summarize what changed, what was tested, and any action the user must take.
- If a required secret or cron-job.org setting is missing, tell the user exactly where to configure it; never ask them to paste a secret into chat.
- Keep instructions precise and actionable. Avoid vague advice such as “configure your deployment” without exact file names and steps.
