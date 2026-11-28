# Chinese Reading Companion --- Claude Code Project Brief

> **Purpose:** Give Claude Code this document as the source of truth for
> building the application in the repository.
>
> **Instruction to Claude Code:** Read this entire document before
> changing files. Inspect the existing repository first. Preserve useful
> work. Then create an implementation plan and build the application
> incrementally. Do not stop at a mockup or architecture proposal.

------------------------------------------------------------------------

## 1. Your role and objective

Act as a senior full-stack engineer, product designer, language-learning
specialist, and deployment and application-security architect.

Build a polished, functional, mobile-first Chinese reading and
vocabulary learning application for one primary user initially.

The user is learning Mandarin and currently estimates their level at
approximately **HSK 3**. The application should help them improve
reading comprehension, vocabulary, character recognition, grammar
awareness, and eventually listening.

This is not a chatbot. It is a structured, cumulative learning product.

The central learning loop is:

1.  Choose a topic or continue a topic series.
2.  Read one short Chinese story at the user's current level.
3.  Tap unfamiliar words or characters to understand them.
4.  Consult the complete Pinyin version when needed.
5.  Answer comprehension questions.
6.  Rate the story difficulty.
7.  Review vocabulary at the appropriate time.
8.  Use learning history to shape future stories.

The app should support consistent daily use, ideally around **10--15
minutes per day**.

Use **Simplified Chinese**, **Mandarin**, tone-marked **Hanyu Pinyin**,
and **English explanations/translations** by default.

------------------------------------------------------------------------

## 2. Product principles

These principles are mandatory and should guide implementation
decisions.

### 2.1 Cumulative learning

The app must remember what the user has encountered, learned, struggled
with, and mastered. New stories should build on previous stories rather
than behave as isolated AI generations.

### 2.2 Separate topic, difficulty, and learning progress

Treat these as independent dimensions:

-   **Topic** determines what the story is about and which thematic
    vocabulary is relevant.
-   **Difficulty** determines the linguistic complexity of the story.
-   **Learning history** determines which words and characters are
    familiar, new, due for review, or difficult.

Changing the topic must not reset difficulty or learning progress.
Selecting a familiar topic must not automatically make the language
easier. Selecting an unfamiliar topic must not automatically make the
language harder.

### 2.3 Teach words as well as characters

Chinese is read in words and phrases, not simply as isolated characters.
The app must support word-level lookup and individual-character lookup.
A word's meaning and pronunciation can differ from what a
character-by-character interpretation suggests.

### 2.4 Prefer trustworthy language data

Do not invent HSK classifications, pronunciation, stroke order, radical
information, or etymology. Use reliable datasets/libraries where
possible, validate AI-generated content, and clearly label information
that is uncertain or unavailable.

### 2.5 AI is a content generator, not the database

Persist stories, vocabulary, learning states, review schedules,
feedback, and quiz results. Do not call Claude again just to redisplay
content already stored.

------------------------------------------------------------------------

## 3. Main application navigation

Create a responsive, premium-feeling interface with these main areas:

1.  **Daily Story**
2.  **Characters & Vocabulary**
3.  **Pinyin**
4.  **Review**
5.  **Progress**

Also include Settings and access to story history/topic history.

The Daily Story is the default landing page.

Use a mobile-first layout that works well on desktop. Chinese text must
be comfortable to read, with clear typography, adequate line spacing,
and large touch targets.

Visual direction:

-   Calm, clean, modern, minimalist.
-   Strong emphasis on Chinese characters.
-   Plenty of whitespace.
-   Subtle vocabulary status indicators.
-   Avoid clutter and excessive gamification.
-   Light and dark themes.
-   Accessible contrast and keyboard navigation.
-   Loading, empty, success, and error states.

Build an installable Progressive Web App if practical.

------------------------------------------------------------------------

## 4. Daily Story experience

### 4.1 Story presentation

Display:

-   Chinese story title.
-   English title.
-   Story date.
-   Selected topic and subtopic.
-   HSK standard and estimated level.
-   Estimated reading time.
-   Chinese story text, preserving paragraphs.
-   Difficulty feedback controls.
-   Link to comprehension questions.
-   Link to story vocabulary.

Initial story length should be approximately **150--250 Chinese
characters**, configurable in Settings. The app may adjust length as the
learner progresses, but should not make stories unnecessarily long.

Stories should be natural, coherent, interesting, and appropriate to the
selected level. Avoid unnatural sentences created only to include a
target vocabulary item.

### 4.2 Clickable words and characters

Every segmented Chinese word should be tappable.

When the user taps a word:

-   Navigate to the Characters & Vocabulary tab.
-   Open the exact word entry.
-   Show its contextual meaning and pronunciation for the story
    sentence.
-   Preserve the story and the user's reading position so they can
    return without losing their place.

Where practical, allow individual characters within a word to be
selected too. Tapping a character must open that exact character entry.

Use a proper Chinese word segmentation solution. Never assume Chinese
text is separated by spaces or split all text into single characters.

Use contextual disambiguation for polyphonic characters. For example, a
character may have different pronunciations depending on the word or
sentence. Show the contextual reading first and other common readings
where useful.

### 4.3 Vocabulary visual status

Use subtle, configurable visual distinctions for:

-   Known/mastered vocabulary.
-   Previously encountered vocabulary.
-   Currently learning vocabulary.
-   New/unseen vocabulary.

Do not overwhelm the reading experience with colors or underlines.
Include a small legend or help affordance.

### 4.4 Story history

Store every generated story. Users must be able to revisit prior
stories, their Pinyin, translations, vocabulary, quiz results, and topic
information.

Refreshing or reopening the app must not regenerate the same day's
story.

------------------------------------------------------------------------

## 5. Topic selection and thematic learning

This is a core feature, not an optional enhancement.

Before generating a story, the user can:

1.  Select a predefined topic.
2.  Enter a custom topic.
3.  Ask the app to choose a random topic.
4.  Continue an existing topic series.

Remember the last selected topic, but allow the user to change it before
generating a story.

### 5.1 Predefined topic library

Create a searchable, curated topic library suitable for an HSK 3
starting level.

Suggested topic categories and topics:

#### Food & Restaurants

-   Restaurants and ordering food.
-   Understanding a menu.
-   Cooking and food preparation.
-   Vegetables and fruit.
-   Meat, fish, and seafood.
-   Ingredients and spices.
-   Drinks.
-   Taste and food preferences.
-   Supermarkets and traditional markets.

#### Travel

-   Hotels and accommodation.
-   Public transportation.
-   Airports and train stations.
-   Sightseeing.
-   Asking for directions.
-   Travel problems.
-   Planning a trip.

#### Daily Life

-   Family and relationships.
-   Household activities.
-   Shopping.
-   Hobbies.
-   Daily routines.
-   Appointments.
-   Neighbours and community.

#### Work & Education

-   Office life.
-   Colleagues.
-   Meetings.
-   School and learning.
-   Language learning.
-   Everyday work situations.

#### Health & Fitness

-   Exercise and sports.
-   Going to the doctor.
-   Healthy food.
-   Sleep and daily habits.
-   Common illnesses and symptoms.

#### Social Life

-   Meeting friends.
-   Invitations.
-   Making plans.
-   Celebrations.
-   Conversations and opinions.

#### Culture & China

-   Chinese festivals.
-   Chinese food culture.
-   Everyday life in China.
-   Traditional customs.
-   Cities and landmarks.
-   Everyday etiquette.

#### Nature & Technology

-   Weather and seasons.
-   Animals and plants.
-   Environment.
-   Computers and smartphones.
-   Everyday technology.

The topic library should be data-driven and easy to extend or edit
through Settings or a maintainable data file.

### 5.2 Custom topics

Provide a text input for any user-defined topic, such as:

-   Visiting a traditional Chinese restaurant.
-   Buying vegetables at a market.
-   Preparing a family dinner.
-   Taking a train in China.
-   Visiting Beijing for the first time.
-   Talking about a favourite hobby.

Claude should interpret the custom topic and choose a suitable everyday
situation. If the topic is broad, narrow it to a coherent,
level-appropriate story without requiring the user to clarify every
time.

A custom topic must still obey the current difficulty, vocabulary
constraints, and learning history. It must not cause an uncontrolled
jump in complexity.

Store the custom topic text and its normalized category/subtopic where
possible.

### 5.3 Thematic vocabulary maps

Each topic should have related subcategories and vocabulary themes.

For example, **Restaurant & Food** can include:

-   Restaurants and ordering.
-   Menus and dishes.
-   Cooking methods.
-   Vegetables.
-   Fruits.
-   Meat and fish.
-   Ingredients and spices.
-   Drinks.
-   Taste and food preferences.
-   Shopping at markets.

Do not attempt to teach every subcategory in one story. Select a small,
coherent vocabulary cluster for each story.

Initially aim for approximately **3--5 genuinely new useful words per
story**, but let the adaptive learning system reduce that number if the
user is struggling.

Prioritize vocabulary that is:

-   Appropriate to the selected HSK standard and current difficulty.
-   Useful in everyday communication.
-   Relevant to the chosen topic.
-   Not already mastered.
-   Suitable for natural inclusion in the story.

### 5.4 Topic progression and learning paths

Support two modes:

-   **Explore:** choose any topic or a random topic.
-   **Learning path:** follow a sequence of related stories and
    vocabulary subtopics.

Example learning path: **Restaurant & Food**

1.  Ordering at a restaurant --- menu, waiter, ordering, rice.
2.  Understanding ingredients --- vegetables, fruit, meat, fish.
3.  Cooking at home --- cooking, frying, boiling, adding, salt.
4.  Describing taste --- sweet, sour, spicy, delicious, fresh.
5.  Shopping at a market --- buying, selling, cheap, expensive, how
    much.
6.  Eating with friends --- preferences, recommendations, sharing,
    paying.

This is an illustrative progression, not a fixed requirement. Validate
vocabulary against the configured HSK vocabulary dataset and the user's
history.

A learning path should:

-   Track current position and completed stories.
-   Track subcategories already covered.
-   Reuse vocabulary from earlier steps.
-   Introduce vocabulary in a sensible sequence.
-   Avoid repetitive plots.
-   Allow pausing, switching paths, and returning later.
-   Never force the user to follow a path.

The user should be able to continue the previous topic series or start
another one.

### 5.5 Topic persistence

Persist:

-   Selected topic.
-   Topic category.
-   Custom topic text.
-   Selected subcategory/vocabulary theme.
-   Learning path identifier, if any.
-   Story sequence/position within the path.
-   Previously covered subcategories.
-   Thematic vocabulary already introduced.

Changing topic must not reset the user's global difficulty or vocabulary
history.

------------------------------------------------------------------------

## 6. Pinyin experience

Provide a dedicated Pinyin tab for every story.

Requirements:

-   Complete story in tone-marked Hanyu Pinyin.
-   Correct word segmentation.
-   Paragraphs aligned with the Chinese original.
-   Toggle between Chinese only, Pinyin only, and Chinese + Pinyin.
-   Easy switching between the original and Pinyin.
-   Preserve punctuation and paragraph structure.

Pinyin must reflect contextual pronunciation, including relevant tone
changes such as third-tone sandhi and the pronunciation of polyphonic
characters.

Do not generate Pinyin through simplistic character-by-character
transliteration.

Use a reliable Mandarin Pinyin conversion library and pronunciation
dictionary with contextual handling. Claude may help resolve contextual
ambiguities, but validate output programmatically where possible. Store
the final validated Pinyin with the story so it does not need to be
regenerated on every visit.

------------------------------------------------------------------------

## 7. Character and Vocabulary dictionary

Create a searchable dictionary with separate word and character entries.

### 7.1 Character entry

Support:

-   Hanzi.
-   Pinyin with tone marks.
-   English meaning(s).
-   Radical.
-   Character components/decomposition where reliable.
-   Stroke count.
-   Stroke-order visualization or diagram when a suitable data source is
    available.
-   HSK level under the configured standard.
-   Common words containing the character.
-   Example sentences and translations.
-   Other common pronunciations where relevant.

### 7.2 Word entry

Support:

-   Complete Chinese word.
-   Pinyin.
-   English meaning.
-   Part of speech/word type.
-   Contextual meaning in the selected story.
-   Explanation of how the characters combine to form the meaning, where
    useful.
-   Example words or collocations.
-   Example sentences with translations.
-   HSK classification under the configured standard.

### 7.3 Personal learning status

Each word and character should have its own learning state:

-   New.
-   Learning.
-   Familiar.
-   Mastered.

Allow manual status changes and saving/removing entries from the
personal vocabulary list.

Do not assume knowing a word means knowing every character in it. Do not
assume recognizing a character means knowing every word containing it.

For polyphonic characters, show the contextually correct reading first.

Do not invent etymological claims, radicals, components, stroke counts,
or stroke order. Clearly indicate when information is unavailable or
uncertain.

------------------------------------------------------------------------

## 8. Difficulty adaptation

At the end of each story, show four buttons:

-   **Easy** --- make the next story slightly harder.
-   **Normal** --- keep approximately the same difficulty.
-   **Hard** --- make the next story slightly easier.
-   **Very Hard** --- make the next story significantly easier.

These labels represent the user's experience of the current story and
the requested adjustment for the next story.

Difficulty must be gradual and multidimensional. Do not simply jump
between HSK levels.

Track and adjust these dimensions independently:

-   Vocabulary complexity.
-   Percentage of unfamiliar vocabulary.
-   Number of genuinely new words.
-   Number of new characters.
-   Sentence length.
-   Grammar complexity.
-   Idioms and less common expressions.
-   Overall story length, within sensible limits.

Start around HSK 3 with an initial target of approximately **90%
familiar vocabulary and 10% new vocabulary**. Treat this as a starting
heuristic, not a rigid mathematical rule. The actual experience may
differ depending on word segmentation, topic vocabulary, and the
learner's knowledge.

An Easy rating should result in a small increase, not an abrupt level
jump. A Very Hard rating should produce a meaningful reduction.

Store every rating and the difficulty profile used for each story.

### 8.1 Use objective learning signals too

Do not rely only on the four subjective buttons. Also consider:

-   Comprehension quiz performance.
-   Vocabulary review success/failure.
-   Words repeatedly looked up.
-   Words marked as difficult.
-   Recent retention trends.

Use these signals carefully. One incorrect answer should not cause a
dramatic difficulty change.

Keep the adaptive logic understandable, configurable, and testable.
Store the decision and its reason so the user can understand why the
next story has a particular target.

------------------------------------------------------------------------

## 9. Comprehension questions

After each story, generate three short questions:

1.  General story comprehension.
2.  Vocabulary understanding.
3.  Sentence or grammar comprehension.

Use multiple-choice answers initially.

After submission, show:

-   Correct answer.
-   Brief explanation.
-   Relevant Chinese vocabulary.
-   English translation where helpful.

Persist answers, scores, and timestamps. Use results as one input to
difficulty adaptation.

Questions should test understanding, not trick the learner with
ambiguous wording.

------------------------------------------------------------------------

## 10. Vocabulary review and spaced repetition

Build a review system using FSRS if a practical, maintained
implementation is available; otherwise use a well-documented SM-2
implementation.

Review categories:

-   Newly encountered vocabulary.
-   Words/characters marked Learning.
-   Previously answered incorrectly.
-   Items due for review.
-   Periodic review of Familiar and Mastered items.

Support different directions:

-   Chinese → English recognition.
-   English → Chinese recognition.
-   Character recognition.
-   Pinyin recognition.

Store review history, scheduling state, next review date, and
performance separately for words and characters.

Avoid showing every item every day. Make the daily review workload
manageable and configurable.

Allow the user to manually mark an item as difficult or suspend an item
from review.

------------------------------------------------------------------------

## 11. Weekly consolidation story

Add a weekly review feature.

By default, every seventh day (or once per seven completed daily
stories), offer a **Review Story** rather than simply adding more new
vocabulary.

The review story should:

-   Reuse vocabulary from recent stories.
-   Emphasize words the user struggled with.
-   Reuse mastered words naturally.
-   Introduce very few or no new words.
-   Use a different plot or context from the previous stories.
-   Include comprehension questions.

The app should not force a review story if the user has not completed
enough recent stories. Make the cadence configurable.

------------------------------------------------------------------------

## 12. Grammar explanations

Identify useful grammar structures appearing in stories.

Examples include:

-   因为......所以......
-   虽然......但是......
-   一边......一边......
-   如果......就......
-   比
-   过
-   着
-   把, when appropriate to the learner's level

Highlight grammar structures unobtrusively. Tapping a highlighted
structure should show:

-   Short English explanation.
-   How the structure works.
-   The relevant sentence from the story.
-   Pinyin.
-   English translation.
-   One or two additional simple examples.

Track grammar structures encountered and allow the user to mark them as
learning or familiar.

Do not label a grammar structure as HSK 3 without validating it against
the configured standard.

------------------------------------------------------------------------

## 13. Audio and listening --- extensible feature

Design the architecture so Mandarin audio can be added without
restructuring the app.

When implemented, support:

-   Native Mandarin text-to-speech.
-   Play the entire story.
-   Play individual sentences.
-   Adjustable playback speed.
-   Sentence highlighting during playback.
-   Replay controls.

Use a suitable Mandarin voice and identify the provider and any
associated costs. Do not pretend that audio is available if no provider
has been configured.

Audio can be a later development phase; do not delay the core reading
application.

------------------------------------------------------------------------

## 14. Progress dashboard

Create a dashboard based on real persisted data:

-   Stories completed.
-   Reading streak.
-   Characters encountered.
-   Known characters.
-   Characters being learned.
-   Mastered characters.
-   Vocabulary encountered.
-   Vocabulary retention.
-   Average comprehension score.
-   New words learned per week.
-   Review completion.
-   Historical story difficulty.
-   Topic and learning-path progress.
-   Activity calendar.

Use clear, meaningful charts and avoid vanity metrics. Explain what each
metric means.

Do not use dummy statistics in the production experience.

------------------------------------------------------------------------

## 15. Settings

Provide settings for:

-   HSK standard (configurable; clearly distinguish HSK 2.0 and HSK
    3.0).
-   Starting/current level.
-   Story length.
-   Daily learning target.
-   New vocabulary target.
-   Topic preferences.
-   Default topic selection behaviour.
-   Review workload.
-   Weekly review cadence.
-   Light/dark mode.
-   Audio preferences when audio is implemented.
-   AI model selection, if supported safely on the backend.

Keep vocabulary datasets separate from story-generation code so they can
be updated independently.

Document the selected HSK dataset, its version, source, and
licensing/usage constraints. Do not silently mix HSK 2.0 and HSK 3.0.

------------------------------------------------------------------------

## 16. AI story generation

Use the Anthropic Claude API only through the backend.

Claude should act as a Mandarin teacher and graded-reader author.

### 16.1 Generation context

Before generating a story, retrieve only relevant context:

-   Current difficulty profile.
-   Selected topic and subtopic.
-   Topic learning-path position, if applicable.
-   Previously generated story summaries or IDs.
-   Known/mastered vocabulary.
-   Vocabulary currently being learned.
-   Words due for review.
-   Difficult or repeatedly missed words.
-   Recent difficulty feedback.
-   Recent comprehension results.
-   Previously introduced characters and grammar structures.
-   HSK vocabulary dataset/version.

Do not send the entire database or every previous story to Claude. Build
a compact, relevant context package.

### 16.2 Story requirements

Stories must:

-   Use natural, grammatically correct Mandarin.
-   Have a coherent plot and everyday context.
-   Match the current linguistic difficulty.
-   Reflect the selected topic.
-   Introduce a manageable number of useful new words.
-   Reuse prior vocabulary naturally.
-   Reinforce words the user struggles with.
-   Avoid unnecessary repetition and unnatural sentences.
-   Avoid introducing advanced grammar or idioms without reason.
-   Have varied characters, settings, and plots over time.

### 16.3 Structured output

Require schema-constrained structured JSON output where supported by the
API. Validate all output on the backend before saving.

The content model should support:

-   Story title in Chinese.
-   English title.
-   Chinese story, preserving paragraphs.
-   English translation, preserving paragraph alignment.
-   Pinyin, preserving paragraph alignment.
-   Word segmentation and character offsets or another robust mapping to
    the original text.
-   Vocabulary list.
-   Character list.
-   Contextual readings for polyphonic characters.
-   New/review vocabulary indicators.
-   HSK classifications with source/standard metadata.
-   Grammar structures and explanations.
-   Three comprehension questions.
-   Correct answers and explanations.
-   Topic/category/subcategory.
-   Learning-path step, if applicable.
-   Difficulty metadata and generation rationale.

Do not rely on AI-generated offsets without validation. Ensure all
clickable spans map to the exact source text. Use a deterministic
segmentation/alignment layer where possible.

Validate JSON with a strict schema. Handle malformed output, missing
fields, invalid vocabulary references, API errors, rate limits, and
timeouts gracefully. Do not save invalid content as a completed story.

### 16.4 HSK validation

HSK terminology and vocabulary differ between HSK 2.0 and HSK 3.0.

Make the selected standard explicit and configurable. Set a documented
default appropriate to the user's starting point, but do not claim that
an entire story is officially HSK 3 merely because it contains some HSK
3 words.

Validate vocabulary against a versioned dataset. Identify out-of-list
words and classify them as familiar, new, proper nouns, or unavoidable
contextual terms where possible.

------------------------------------------------------------------------

## 17. Technical architecture

Preferred stack:

### Frontend

-   React.
-   TypeScript.
-   Vite.
-   Tailwind CSS.
-   Maintainable component structure.
-   PWA support where practical.

### Frontend hosting and source control

-   Public GitHub repository.
-   GitHub Pages hosts the static React/Vite production build.
-   GitHub Actions builds and deploys the frontend to GitHub Pages.
-   The frontend must be treated as public: all bundled code and assets are visible to anyone.

### Backend

-   Vercel Functions (TypeScript) as a separate server-side API.
-   The backend alone calls the Anthropic Claude API.
-   Deploy the backend separately from GitHub Pages, preferably from the same public repository using a clearly separated `/api` or backend project structure supported by Vercel.

### Authentication and database

-   Supabase Auth for user sign-in and session management.
-   Supabase Postgres for persistent application data.
-   Use authenticated user identity on every private API operation and enforce per-user data access. Enable Row Level Security (RLS) on tables containing user data.
-   Never expose the Supabase service-role key to the browser. Prefer user-scoped access with verified JWTs and RLS; use privileged server-side access only where required.

Do not use Cloudflare Workers, Cloudflare D1, or Cloudflare Zero Trust as part of the target architecture. The user specifically wants GitHub Pages for the public frontend. If the existing repository already contains Cloudflare-specific work, explain what should be retained, migrated, or removed before changing it.

### 17.0 Deployment topology and trust boundaries

The intended production topology is:

1. Public GitHub repository contains frontend source, backend source, migrations, tests, and documentation, but no credentials.
2. GitHub Actions builds the Vite frontend and deploys only the static build output to GitHub Pages.
3. GitHub Pages serves the public frontend. It is not a trusted environment and cannot hold secrets or execute a secure server-side Anthropic integration.
4. The frontend sends HTTPS requests to a separately deployed Vercel Functions API.
5. The Vercel API verifies Supabase Auth access tokens, checks authorization and usage limits, accesses Supabase Postgres, and calls Anthropic using its server-side secret.
6. Supabase Auth handles sign-in; Supabase Postgres stores user data with RLS enabled.

Use environment-specific configuration for local development, preview, and production. The production GitHub Pages URL must be configured explicitly as an allowed frontend origin. Do not assume that deploying the static site also deploys the API.

### 17.1 Security --- mandatory

The GitHub repository and GitHub Pages frontend are public. Assume that anyone can inspect the frontend source, bundled JavaScript, network calls, and static assets. Security must be enforced by the backend, not by hiding frontend code.

-   The Anthropic API key must exist exclusively as a Vercel server-side environment secret named `ANTHROPIC_API_KEY`.
-   Never place the Anthropic key in React code, Vite environment variables, `VITE_*` variables, HTML, browser storage, GitHub Actions frontend build variables, committed files, logs, or API responses.
-   The browser must call the Vercel backend; it must never call Anthropic directly.
-   Implement real user authentication with Supabase Auth. The backend must verify the Supabase access token on every protected request; do not trust a user ID supplied by the browser.
-   Enforce authorization and per-user data isolation. Enable and test Supabase Postgres Row Level Security for user-owned data.
-   Never expose the Supabase service-role key to the browser. Store privileged Supabase credentials only as Vercel server-side secrets and use them only when strictly necessary.
-   Configure strict CORS to allow only the exact GitHub Pages production origin and explicitly configured local development origins. CORS is an additional browser safeguard, not authentication.
-   Validate and sanitize all backend inputs and enforce request-size limits.
-   Add server-side rate limiting, per-user daily generation limits, maximum output-token limits, allowed-model restrictions, and safeguards against repeated or concurrent generation requests.
-   Prevent arbitrary proxying: users must not be able to submit arbitrary Anthropic URLs, model names, system prompts, token limits, or raw provider request bodies.
-   Avoid exposing raw internal errors, secrets, stack traces, or sensitive provider responses.
-   Protect state-changing endpoints against abuse; use authenticated requests and appropriate origin/CSRF protections.
-   Never commit `.env`, `.env.local`, `.env.production`, `.dev.vars`, credentials, service-role keys, or API keys. Commit only `.env.example` with clearly fake placeholders.
-   Add secret scanning or a documented secret-check step before public commits. If a secret is ever committed, removing it from the latest commit is not sufficient: revoke/rotate it immediately.

Document the exact setup for GitHub Pages, Vercel environment variables, Supabase Auth, allowed origins, and production authentication. Do not claim that any service is configured until verified.

### 17.2 Database and persistence

Use Supabase Postgres for:

-   User profile and settings.
-   Stories and story metadata.
-   Story translations and Pinyin.
-   Word and character records.
-   Learning status.
-   Topic library and topic history.
-   Learning paths and path progress.
-   Review schedules and review history.
-   Difficulty feedback and difficulty profiles.
-   Comprehension questions and answers.
-   Grammar records and progress.
-   Daily activity/streaks.

Create versioned SQL migrations and document the schema and
relationships.

Use appropriate indexes and constraints. Design for one user initially
but avoid hardcoding assumptions that make future multi-user support
impossible.

### 17.3 Daily story idempotency

Generate at most one default daily story per user per local calendar
day, unless the user explicitly requests an additional story.

Use the user's configured timezone (default can be selected during
setup; do not hardcode server UTC as the user's day boundary).

Prevent duplicate generation caused by refreshes, retries, or
simultaneous requests. Use an appropriate database uniqueness constraint
and safe generation workflow.

If generation fails, allow a safe retry without creating duplicate
completed stories.

Do not regenerate an existing story on refresh. Store all generated
content and retrieve it from Supabase Postgres.

Allow access to previous stories.

### 17.4 Cost management

-   Generate only when necessary.
-   Persist generated content.
-   Cache dictionary explanations.
-   Do not call Claude to retrieve existing content.
-   Send compact relevant learning context.
-   Set reasonable token limits.
-   Make model selection configurable on the backend.
-   Add safeguards against repeated generation requests.
-   Consider logging token usage and estimated API cost without storing
    unnecessary personal data.

------------------------------------------------------------------------

## 18. Suggested data model

Claude Code should refine this after repository inspection, but the
design should cover the following logical entities:

-   `users`
-   `user_settings`
-   `stories`
-   `story_paragraphs` or structured story content
-   `topics`
-   `topic_subcategories`
-   `learning_paths`
-   `learning_path_steps`
-   `user_topic_progress`
-   `vocabulary_entries`
-   `character_entries`
-   `user_vocabulary`
-   `user_characters`
-   `story_vocabulary`
-   `story_characters`
-   `grammar_entries`
-   `user_grammar_progress`
-   `comprehension_questions`
-   `comprehension_attempts`
-   `review_cards` or review scheduling state
-   `review_attempts`
-   `difficulty_feedback`
-   `difficulty_profiles`
-   `daily_activity`
-   `generation_logs` or usage records

Avoid unnecessary duplication. Use stable IDs and appropriate unique
constraints. Store source/dataset version information for HSK
classifications and linguistic data.

------------------------------------------------------------------------

## 19. API design

Design a clear backend API. Exact routes may be adapted, but it should
cover:

-   Retrieve today's story.
-   Generate today's story if none exists.
-   Generate an explicitly requested additional story.
-   Retrieve story history.
-   Retrieve a story by ID.
-   Retrieve a word entry.
-   Retrieve a character entry.
-   Search dictionary.
-   Save/update vocabulary status.
-   Save/update character status.
-   Submit difficulty feedback.
-   Retrieve/submit comprehension answers.
-   Retrieve due reviews.
-   Submit review result.
-   Retrieve progress/dashboard data.
-   Retrieve topic library.
-   Search topics.
-   Create/select a custom topic.
-   Retrieve learning paths.
-   Start/continue/pause a learning path.
-   Retrieve/update settings.

Validate every request and response. Keep frontend API types
synchronized with backend schemas.

------------------------------------------------------------------------

## 20. Development methodology

Work in phases. Do not try to implement every feature in one
unstructured pass.

### Phase 0 --- Inspect and plan

Inspect the existing repository, identify existing code and tooling, and
preserve useful work.

Create or update:

-   `README.md`
-   `ARCHITECTURE.md`
-   `DATABASE.md`
-   `DEVELOPMENT_PLAN.md`
-   `PROGRESS.md`
-   `.env.example` (with placeholders only)
-   `.gitignore`

Document assumptions, decisions, dependencies, commands, and outstanding
manual setup.

Then proceed with implementation. Do not stop after writing documents.

### Phase 1 --- Functional reading MVP

Implement and test:

1.  Application shell and navigation.
2.  Daily Story screen.
3.  Topic selector with predefined and custom topics.
4.  Claude API integration through the Vercel backend.
5.  Structured story generation and validation.
6.  Chinese story display.
7.  Pinyin display.
8.  Word and character segmentation/click handling.
9.  Dictionary entry views.
10. Four difficulty feedback buttons.
11. Supabase Postgres persistence and daily idempotency.
12. Story history.

The MVP must work end-to-end with a real API configuration. If
credentials are not available, provide a clearly marked local
development fixture/mock mode, but do not present mock content as real
AI generation.

### Phase 2 --- Cumulative learning

Implement:

1.  Word and character learning status.
2.  Vocabulary tracking.
3.  Topic/subcategory history.
4.  Learning paths.
5.  Review system and spaced repetition.
6.  Comprehension questions.
7.  Adaptive difficulty using subjective and objective signals.
8.  Weekly consolidation story.
9.  Grammar explanations.
10. Progress dashboard.

### Phase 3 --- Quality and deployment

Implement:

1.  Vercel Functions configuration and deployment documentation.
2.  Supabase Postgres schema, migrations, indexes, and production setup.
3.  Supabase Auth configuration and protected backend endpoints.
4.  Vercel server-side environment secrets.
5.  GitHub Actions workflow to build and deploy the frontend to GitHub Pages.
6.  Strict CORS allowlist for the GitHub Pages origin.
7.  Error handling and observability without logging secrets.
8.  Security checks, rate limits, and per-user usage limits.
9.  Automated tests, including authentication and authorization tests.
10. Responsive and accessibility checks.
11. PWA installation and caching where appropriate.

### Phase 4 --- Optional enhancements

Consider:

-   Mandarin text-to-speech.
-   Sentence-by-sentence audio.
-   Playback speed.
-   Sentence highlighting.
-   Stroke-order animations.
-   Anki export/import.
-   Offline access to cached stories.
-   Weekly learning summaries.

Do not allow optional enhancements to delay a reliable core reading
experience.

------------------------------------------------------------------------

## 21. Testing and acceptance criteria

Create automated tests for critical application and learning behaviour.

At minimum, verify:

### Stories and topics

-   A predefined topic can be selected.
-   A custom topic can be entered.
-   Random topic selection works.
-   A story reflects the selected topic.
-   Topic vocabulary is relevant and level-appropriate.
-   Topic progression is persisted.
-   The user can continue a previous topic series.
-   Changing topics does not reset global difficulty or learning
    progress.
-   Refreshing does not generate another daily story.
-   Simultaneous requests do not create duplicate daily stories.
-   Previous stories remain accessible.

### Text and dictionary

-   Chinese segmentation works correctly.
-   Every clickable word maps to the correct dictionary entry.
-   Character selection opens the correct character entry.
-   Returning from the dictionary preserves story and reading position.
-   Pinyin corresponds to the original Chinese.
-   Paragraph alignment is preserved.
-   Polyphonic characters use the contextual reading where supported.
-   Missing linguistic data is handled honestly rather than fabricated.

### Difficulty and learning

-   Easy increases next-story difficulty slightly.
-   Normal maintains approximately the same difficulty.
-   Hard reduces difficulty slightly.
-   Very Hard reduces difficulty significantly.
-   Topic changes do not affect difficulty.
-   Comprehension results persist.
-   Review results persist.
-   Repeatedly missed vocabulary is reintroduced appropriately.
-   Mastered vocabulary is reused occasionally and naturally.
-   Weekly consolidation stories prioritize recent learning.

### Security and operations

-   API keys are never exposed to browser code or network responses.
-   Unauthenticated requests are rejected.
-   Invalid requests are rejected safely.
-   Claude API errors are handled gracefully.
-   Rate limits and generation safeguards work.
-   Database migrations run successfully.
-   Production build succeeds.
-   Tests do not rely solely on static mock interfaces.

Do not mark a feature complete merely because its UI exists. Verify the
underlying behaviour.

------------------------------------------------------------------------

## 22. Documentation and handover

At completion, provide clear instructions for:

1.  What has been implemented.
2.  Repository structure.
3.  Local development setup.
4.  Required dependencies and commands.
5.  Anthropic API key setup.
6.  Supabase project creation, Auth setup, database migrations, and RLS policies.
7.  Vercel project creation and backend deployment.
8.  Vercel environment-secret configuration, including `ANTHROPIC_API_KEY`.
9.  GitHub Pages enablement and GitHub Actions deployment setup for the public frontend.
10. Configure the exact production frontend origin in backend CORS settings.
11. How to update the HSK vocabulary dataset.
12. How to add or edit predefined topics and learning paths.
13. How to run tests.
14. Known limitations and future enhancements.

Never claim a deployment, external account connection, GitHub Pages, Vercel, or Supabase configuration succeeded unless it was actually completed and verified.

If a required external credential or permission is missing, implement
everything possible and give precise manual steps for the remaining
work.

------------------------------------------------------------------------

## 23. Final working instructions to Claude Code

1.  Read this document completely.
2.  Inspect the current repository before editing.
3.  Identify existing framework, files, dependencies, and deployment
    configuration.
4.  Produce a concise implementation plan and architecture decisions.
5.  Create/update the project documentation.
6.  Implement Phase 1 end-to-end.
7.  Run tests and a production build.
8.  Fix errors before moving on.
9.  Continue through later phases where practical, keeping the
    application usable at each stage.
10. Update `PROGRESS.md` as work proceeds.
11. Do not delete existing useful work without a clear reason.
12. Do not silently substitute mock data for required real
    functionality.
13. Do not expose secrets.
14. Do not stop at a plan or prototype.

Make sensible technical and product decisions independently. Ask me only
when a decision genuinely requires my credentials, an external account
action, or an important preference that cannot be safely inferred.

**The priority is a secure, reliable, genuinely useful Chinese reading
application that supports long-term cumulative learning.**
