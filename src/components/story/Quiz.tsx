import { useState } from 'react';
import type { Question } from '../../schemas/story.schema';

/** Chosen option index per question; null while unanswered. */
export type QuizAnswers = (number | null)[];

export function quizScore(questions: Question[], answers: QuizAnswers): number {
  return questions.reduce((n, q, i) => n + (answers[i] === q.correctAnswerIndex ? 1 : 0), 0);
}

const LETTERS = ['A', 'B', 'C', 'D'];

/** Three comprehension questions. Each is answered once; the answer and explanation are shown right away. */
export function Quiz({
  questions,
  initialAnswers,
  onAnswer,
}: {
  questions: Question[];
  initialAnswers?: QuizAnswers;
  onAnswer?: (answers: QuizAnswers) => void;
}) {
  const [answers, setAnswers] = useState<QuizAnswers>(() => initialAnswers ?? questions.map(() => null));
  const [showEnglish, setShowEnglish] = useState(false);
  const answered = answers.filter((a) => a !== null).length;

  const choose = (q: number, option: number) => {
    if (answers[q] !== null) return;
    const next = answers.map((a, i) => (i === q ? option : a));
    setAnswers(next);
    onAnswer?.(next);
  };

  return (
    <section aria-labelledby="quiz-heading" className="mt-10">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="quiz-heading" className="text-lg font-semibold">
          Check your understanding
        </h2>
        <button
          type="button"
          aria-pressed={showEnglish}
          onClick={() => setShowEnglish((s) => !s)}
          className="rounded-full border border-stone-300 px-3 py-1 text-sm aria-pressed:bg-stone-900 aria-pressed:text-white dark:border-stone-700 dark:aria-pressed:bg-stone-100 dark:aria-pressed:text-stone-900"
        >
          English help
        </button>
      </div>
      <ol className="space-y-4">
        {questions.map((q, qi) => {
          const chosen = answers[qi] ?? null;
          const correct = chosen === q.correctAnswerIndex;
          return (
            <li key={qi} className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
              <fieldset>
                <legend className="mb-3">
                  <span className="mr-2 text-sm text-stone-600 dark:text-stone-400">{qi + 1}.</span>
                  <span lang="zh-CN" className="hanzi text-lg">
                    {q.question}
                  </span>
                  {showEnglish && <span className="block text-sm text-stone-600 dark:text-stone-400">{q.questionEnglish}</span>}
                </legend>
                <div className="grid gap-2">
                  {q.options.map((option, oi) => {
                    const state =
                      chosen === null ? 'idle' : oi === q.correctAnswerIndex ? 'correct' : oi === chosen ? 'wrong' : 'other';
                    return (
                      <button
                        key={oi}
                        type="button"
                        disabled={chosen !== null}
                        onClick={() => choose(qi, oi)}
                        aria-pressed={chosen === oi}
                        className={[
                          'flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors',
                          state === 'idle' && 'border-stone-300 hover:border-accent-600 hover:bg-accent-50 dark:border-stone-700 dark:hover:bg-accent-700/20',
                          state === 'correct' && 'border-emerald-600 bg-emerald-50 dark:bg-emerald-900/30',
                          state === 'wrong' && 'border-red-600 bg-red-50 dark:bg-red-900/30',
                          state === 'other' && 'border-stone-200 opacity-60 dark:border-stone-800',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-stone-100 text-xs font-medium dark:bg-stone-800">
                          {LETTERS[oi]}
                        </span>
                        <span lang="zh-CN" className="hanzi">
                          {option}
                        </span>
                        {state === 'correct' && <span className="ml-auto text-sm text-emerald-700 dark:text-emerald-300">Correct answer</span>}
                        {state === 'wrong' && <span className="ml-auto text-sm text-red-700 dark:text-red-300">Your answer</span>}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              {chosen !== null && (
                <p role="status" className="mt-3 text-sm">
                  <span className={correct ? 'font-medium text-emerald-700 dark:text-emerald-300' : 'font-medium text-red-700 dark:text-red-300'}>
                    {correct ? 'Correct. ' : 'Not quite. '}
                  </span>
                  {q.explanation}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {answered === questions.length && (
        <p className="mt-4 font-medium">
          You got {quizScore(questions, answers)} of {questions.length} right.
        </p>
      )}
    </section>
  );
}
