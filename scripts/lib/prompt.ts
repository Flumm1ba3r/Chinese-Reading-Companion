import { MAX_HARD_WORDS, maxWordLevel } from './level-check';
import type { StoryPlan } from './plan';

export const PROMPT_VERSION = '4';

/** Plain-language difficulty guidance for a level on the 1.0–6.0 scale. */
export function levelGuidance(level: number): string {
  const base = Math.min(6, Math.max(1, Math.round(level)));
  const lines: Record<number, string> = {
    1: 'Use almost only HSK 1 words. Short sentences (mostly under 10 characters), simple statements and questions with 是, 有, 在, 想, 要. 4–5 target words, at most 3 of them new.',
    2: 'Use mainly HSK 1–2 words. Short sentences (mostly under 14 characters), simple time words, 了 for completed actions, basic measure words. 5–6 target words, at most 4 new.',
    3: 'Use mainly HSK 1–3 words, with a few HSK 4 words where natural. Sentences mostly 10–20 characters; patterns such as 因为…所以…, 虽然…但是…, 一边…一边…, 比, 把, result complements. 6–8 target words, at most 6 new.',
    4: 'Use mainly HSK 1–4 words, a few HSK 5 words. Sentences up to about 25 characters, some subordinate clauses, 被, 连…都…, 既然, 只要…就…. 7–9 target words, at most 7 new.',
    5: 'Use HSK 1–5 vocabulary freely with occasional HSK 6 words. Longer, varied sentences, more formal connectors and some idiomatic expressions. 8–10 target words.',
    6: 'Use natural, rich vocabulary including HSK 6 and beyond where it fits; complex sentences and common chengyu. 8–10 target words.',
  };
  const offset = level - base;
  const nudge =
    offset >= 0.15
      ? ' Aim slightly above this level: a little more new vocabulary and a few longer sentences.'
      : offset <= -0.15
        ? ' Aim slightly below this level: fewer new words and shorter sentences.'
        : '';
  return lines[base]! + nudge;
}

export const SYSTEM_PROMPT = `You write short graded reading stories for an adult learner of Mandarin Chinese and the learning material that goes with them. Your output is shown in a learning app, word by word, so accuracy matters more than flourish.

Story
- Simplified Chinese, natural contemporary Mandarin as people actually speak and write it. No sentences written only to show off vocabulary.
- 220–260 Chinese characters in total (never fewer than 200), split into 3–4 short paragraphs. Count before answering.
- A coherent everyday situation with a small plot or problem and an ending. Start from the situation you are given. Vary characters, names, places and plots; do not reuse the plots, problems or settings of the recent stories you are given.
- The ending, and any lesson a character draws, must follow logically from what happened in the story.
- Speech: keep everything a character says inside one pair of quotation marks “…”, even when it runs over several sentences; never leave part of a quotation outside the marks.
- Write numbers, times and prices in Chinese characters, not digits. Do not use Latin letters. Avoid erhua (儿) word endings.
- estimatedReadingMinutes is the time for the whole session (reading, looking up words, grammar and quiz), usually 10–15.

Segmentation (tokens)
- Split each sentence into tokens: words as a dictionary would list them, and every punctuation mark as its own token. The token texts joined together must equal the sentence exactly, with no spaces added or removed.
- Put a short English gloss on every word token (empty string for punctuation). Use an empty string for any field that does not apply.

Pinyin
- Token pinyin: tone marks, one syllable per Chinese character, syllables separated by single spaces (菜单 → "cài dān"). Empty string for punctuation.
- Always write the dictionary tone. Never write spoken tone changes into the pinyin: 一 is always yī (一个 "yī gè", 一直 "yī zhí", 一边 "yī biān"), 不 is always bù, and third tones stay third tones. Use pinyinNote only where the spoken tone differs from the written pinyin (一 and 不 changes, A不A questions, verb-一-verb) or a reading is unusual; do not add notes for ordinary neutral tones such as 喜欢 xǐ huan or 东西 dōng xi. Explain it in pinyinNote, e.g. "不 is read bú here because the next syllable is fourth tone."
- Neutral-tone syllables have no tone mark (了 le, 的 de, 吗 ma, 们 men, 子 in 样子 zi). Capitalise the first letter of every personal name and place name (小林 "Xiǎo Lín", 北京 "Běi jīng"), in token pinyin and everywhere else. For characters with several readings, use the reading that fits this sentence.

Vocabulary (target words)
- Choose target words that appear verbatim in the story and are at or slightly above the learner's level (for HSK 3: mostly HSK 3–4 words, never HSK 1–2 words such as 因为 or 喜欢). Mark every token that is (or contains) a target word with vocab = that word.
- Give dictionary pinyin, a concise English meaning, part of speech, the meaning in this story, a new short example sentence (not from the story) with pinyin and English, and for words of two or more characters what each character contributes.
- In characterBreakdown give each character's ordinary dictionary meaning (泡 "bubble", not "bulb"). If a character's role in the word is not obvious, write its basic meaning and add "(meaning not obvious in this word)" instead of inventing an explanation.
- Some target words may be words from earlier stories that are worth reviewing.

Characters
- Give entries for 4–8 useful characters taken from the target words: readings, core meanings and 2–3 common words containing the character.
- Do not give radicals, components, stroke counts, stroke order or etymology.

Grammar
- Give 0–2 grammar points only if the story contains a pattern genuinely worth teaching at this level. The story example must be quoted exactly from the story. Explain in simple English when the pattern is used, and add one more short example.
- Every rule you state (word order, position, what may be left out) must be true of both examples. For instance, if the story example has the subject before 虽然, do not say that 虽然 must come first. Check this before answering.

Questions
- Exactly 3 multiple-choice comprehension questions in simple, natural Chinese that a native speaker would ask (with an English version), 3 options each, exactly one correct, testing understanding of the story rather than trick details. Vary the position of the correct answer. Explanations in English, citing the story.

Use English for all explanations. If you are not sure of a fact about a word or character, leave it out rather than guess.`;

export function userPrompt(plan: StoryPlan, problems: string[] = []): string {
  const parts = [
    `Write the story for ${plan.date}.`,
    `Topic: ${plan.topicLabel}.`,
    `Situation to start from: ${plan.scenario}. Build your own characters and plot around it.`,
    `Learner level: about HSK ${plan.targetLevel.toFixed(1)}. ${levelGuidance(plan.targetLevel)}`,
    `Word limit: do not use words above HSK ${maxWordLevel(plan.targetLevel)} (HSK 2.0 list), except at most ${MAX_HARD_WORDS} that the story really needs; prefer a simpler word or a short description (for example 比赛 rather than 龙舟赛). The title must use only words up to HSK ${maxWordLevel(plan.targetLevel)}. Stories with more are rejected automatically.`,
  ];
  if (plan.path) {
    parts.push(
      `This is step ${plan.path.step} of the learning path "${plan.path.title}" (${plan.path.description}). It should stand on its own but build on the earlier steps with a new situation.`,
    );
    if (plan.path.previous.length > 0) {
      parts.push(`Earlier steps:\n${plan.path.previous.map((p) => `- ${p.title}: ${p.summary}`).join('\n')}`);
    }
  }
  if (plan.recent.length > 0) {
    parts.push(
      `Recent stories (do not repeat their plots, problems, settings or titles):\n${plan.recent.map((r) => `- ${r.title} (${r.titleEnglish}), ${r.topic}: ${r.summary}`).join('\n')}`,
    );
  }
  if (plan.knownVocabulary.length > 0) {
    parts.push(`Target words of earlier stories (the learner has seen these; reuse a few naturally if it fits):\n${plan.knownVocabulary.join('、')}`);
  }
  if (problems.length > 0) {
    parts.push(
      `A previous attempt was rejected by automatic checks for these reasons. Write a new story that avoids them:\n${problems.map((p) => `- ${p}`).join('\n')}`,
    );
  }
  return parts.join('\n\n');
}
