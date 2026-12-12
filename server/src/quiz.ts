import type { Content, QuizInfo } from '../../shared/protocol.ts'
import { BOTNACHTEN } from './quizzes/botnachten.ts'
import { WEIHNACHTSFEIER } from './quizzes/weihnachtsfeier.ts'
import { ZUGABE } from './quizzes/zugabe.ts'

type Base = {
  title: string
  /** Optional picture shown with the question. */
  image?: string
  /** Seconds to answer. */
  time: number
  /** Shown with the solution once the answers are in: a punchline, the story behind it. */
  note?: string
}

export type ChoiceQuestion = Base & {
  /** single: exactly one option is correct. multiple: one or more; players may also send none. */
  kind: 'single' | 'multiple'
  /** 2–6 options. Each shows text, an image, an audio clip, or a combination. */
  options: (Content & { correct?: boolean })[]
  /** A trick question: none of the options is right. Only an answer with nothing picked scores. */
  noneCorrect?: boolean
}

export type EstimateQuestion = Base & {
  kind: 'estimate'
  min: number
  max: number
  /** The finest steps a guess moves in. */
  step: number
  /**
   * 'log' gives every power of ten the same room on the slider, for odds and other values that span
   * magnitudes. The tolerance is then counted in powers of ten: 2 means a guess 100 times too high or
   * too low scores nothing.
   */
  scale?: 'linear' | 'log'
  /** Written right before the number, e.g. '1/' for odds. */
  prefix?: string
  unit?: string
  answer: number
  /** How far off a guess may be before it scores nothing. Points fall linearly up to there. */
  tolerance: number
}

export type MatchQuestion = Base & {
  kind: 'match'
  /** 2–6 pairs. The right column is shuffled for every game. */
  pairs: { left: Content; right: Content }[]
}

export type OrderQuestion = Base & {
  kind: 'order'
  /** 2–6 items, listed in the right order. Players get them shuffled for every game. */
  items: Content[]
  /** What the first and the last place stand for, e.g. ['früher', 'später']. Default: zuerst / zuletzt. */
  ends?: [string, string]
}

export type Question = ChoiceQuestion | EstimateQuestion | MatchQuestion | OrderQuestion

/** Each chapter opens with a title card on the big screen. Questions are numbered across the whole quiz. */
export type Chapter = { title: string; questions: Question[] }

export type Quiz = {
  /** Stable name for the host's choice. */
  id: string
  title: string
  /** One line for the host on what the quiz is about. */
  blurb: string
  chapters: Chapter[]
}

/** The quizzes a host can choose from. The first one is preselected in a new lobby. */
export const QUIZZES: Quiz[] = [WEIHNACHTSFEIER, BOTNACHTEN, ZUGABE]

/** All questions in play order. */
export const questionsOf = (quiz: Quiz): Question[] => quiz.chapters.flatMap((c) => c.questions)

export const infoOf = (quiz: Quiz): QuizInfo => ({
  id: quiz.id,
  title: quiz.title,
  blurb: quiz.blurb,
  questionCount: questionsOf(quiz).length,
  chapters: quiz.chapters.map((c) => c.title),
})

/** Fails fast on a quiz that could not be played. */
export function validateQuiz(quiz: Quiz): void {
  if (!quiz.id.trim() || !quiz.title.trim()) throw new Error('Quiz needs an id and a title')
  if (quiz.chapters.length === 0) throw new Error('Quiz has no chapters')
  quiz.chapters.forEach((chapter, c) => {
    if (!chapter.title.trim()) throw new Error(`Chapter ${c + 1} needs a title`)
    if (chapter.questions.length === 0) throw new Error(`Chapter ${c + 1} has no questions`)
  })

  const fail = (i: number, why: string): never => {
    throw new Error(`Quiz question ${i + 1}: ${why}`)
  }
  questionsOf(quiz).forEach((q, i) => {
    if (!(q.time > 0)) fail(i, 'time must be positive')
    if (q.kind === 'estimate') {
      if (!(q.min < q.max) || !(q.step > 0)) fail(i, 'needs min < max and a positive step')
      if (q.scale === 'log' && !(q.min > 0)) fail(i, 'a log scale needs a positive min')
      if (q.answer < q.min || q.answer > q.max) fail(i, 'answer must lie between min and max')
      if (!(q.tolerance > 0)) fail(i, 'tolerance must be positive')
    } else if (q.kind === 'match') {
      if (q.pairs.length < 2 || q.pairs.length > 6) fail(i, 'needs 2–6 pairs')
    } else if (q.kind === 'order') {
      if (q.items.length < 2 || q.items.length > 6) fail(i, 'needs 2–6 items')
      if (q.items.some((item) => !item.text && !item.image)) fail(i, 'every item needs text or an image')
    } else {
      if (q.options.length < 2 || q.options.length > 6) fail(i, 'needs 2–6 options')
      const correct = q.options.filter((o) => o.correct).length
      if (q.noneCorrect) {
        if (q.kind === 'single') fail(i, 'noneCorrect needs multiple choice, where an answer may pick nothing')
        if (correct !== 0) fail(i, 'a question marked noneCorrect cannot have a correct option')
      } else if (q.kind === 'single' && correct !== 1) fail(i, 'single choice needs exactly one correct option')
      else if (q.kind === 'multiple' && correct < 1) fail(i, 'multiple choice needs at least one correct option')
      if (q.options.some((o) => !o.text && !o.image && !o.audio)) fail(i, 'every option needs text, image or audio')
    }
  })
}

/** Checks every quiz, and that hosts can tell them apart. */
export function validateQuizzes(quizzes: Quiz[]): void {
  if (quizzes.length === 0) throw new Error('No quiz to play')
  for (const quiz of quizzes) validateQuiz(quiz)
  const ids = new Set(quizzes.map((q) => q.id))
  if (ids.size !== quizzes.length) throw new Error('Two quizzes share an id')
}
