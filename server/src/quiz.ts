import type { Content } from '../../shared/protocol.ts'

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

export type Question = ChoiceQuestion | EstimateQuestion | MatchQuestion

/** Each chapter opens with a title card on the big screen. Questions are numbered across the whole quiz. */
export type Chapter = { title: string; questions: Question[] }

export type Quiz = { title: string; chapters: Chapter[] }

/** All questions in play order. */
export const questionsOf = (quiz: Quiz): Question[] => quiz.chapters.flatMap((c) => c.questions)

/**
 * The one fixed quiz. Media paths (for `image` and `audio`) point into client/public.
 * Name media files neutrally: players can see the file names in their browser.
 */
export const QUIZ: Quiz = {
  title: 'Das luhbots-Weihnachtsquiz',
  chapters: [
    {
      title: 'luhbots allgemein',
      questions: [
        {
          kind: 'single',
          title: 'Wie heißt unser Maskottchen?',
          time: 20,
          options: [
            { text: 'Sherlocktopus', correct: true },
            { text: 'Whatsopus' },
            { text: 'Okti' },
            { text: 'Hat keinen Namen' },
          ],
        },
        {
          kind: 'single',
          title: 'Welches war unser erster Wettkampf des Jahres?',
          time: 20,
          options: [{ text: 'German Open', correct: true }, { text: 'Schubert Cup' }, { text: 'Robocup Südkorea' }],
        },
        {
          kind: 'single',
          title: 'Welches ist das Lieblingsmusical der Software?',
          time: 20,
          options: [
            { text: 'Epic' },
            { text: 'Phantom der Oper' },
            { text: 'Hamilton', correct: true },
            { text: 'König der Löwen' },
          ],
        },
        {
          kind: 'single',
          title: 'Wie lange brauchen die PCBs der Elektronik durchschnittlich für die Fertigung?',
          time: 20,
          options: [{ text: '2 Wochen' }, { text: '1 Monat' }, { text: '2 Monate', correct: true }, { text: '1 Woche' }],
          note: '2 Monate oder mehr',
        },
        {
          kind: 'single',
          title: 'Wie viele Arbeitsunfälle gab es dieses Jahr?',
          time: 20,
          options: [{ text: '1' }, { text: '5' }, { text: '16' }, { text: '0', correct: true }],
          note: '0, denn wir arbeiten hier nicht. Das ist Freizeit.',
        },
        {
          kind: 'single',
          title: 'Wie heißt die Liste der Strategie, auf die schlecht fahrende Roboter gepackt werden?',
          time: 20,
          options: [{ text: 'HS', correct: true }, { text: 'AL' }, { text: 'HL' }, { text: 'AS' }],
          note: 'HS für Hurensohn',
        },
        {
          kind: 'estimate',
          title: 'Wie hoch ist die Wahrscheinlichkeit, dass man beim Starten der Gen-1-Roboter gerickrolled wird?',
          time: 30,
          scale: 'log',
          min: 1,
          max: 1_000_000,
          step: 1,
          prefix: '1/',
          answer: 1000,
          tolerance: 2,
        },
        {
          kind: 'single',
          title: 'Wo gehen die luhbots oft nach dem Teamtreffen hin?',
          time: 20,
          options: [{ text: 'Pizza essen' }, { text: 'Döner essen', correct: true }, { text: 'Kiosk' }],
          note: 'Döner essen natürlich! Wann Tadim-Sponsoring?',
        },
        {
          kind: 'single',
          title: 'Wie viele Spenden wurden letztes Jahr eingenommen?',
          time: 20,
          options: [{ text: '100' }, { text: '300' }, { text: '4500' }, { text: '7500', correct: true }],
        },
        {
          kind: 'single',
          title: 'Wie lange übt Horsepower schon Falschparken aus?',
          time: 20,
          options: [{ text: '2 Tage' }, { text: '1 Woche' }, { text: '2 Wochen', correct: true }, { text: '5 Tage' }],
        },
        {
          kind: 'multiple',
          title: 'Welche Abteilung hat meistens Schuld, wenn die Roboter nicht laufen?',
          time: 25,
          options: [
            { text: 'Elektronik', correct: true },
            { text: 'Mechanik', correct: true },
            { text: 'Software', correct: true },
            { text: 'Strategie', correct: true },
          ],
          note: 'Alle gemeinsam, denn wir sind ein Team!',
        },
        {
          kind: 'multiple',
          title: 'Über welche Maschinen verfügen wir nicht?',
          time: 20,
          noneCorrect: true,
          options: [{ text: 'Drehmaschine' }, { text: 'Fräse' }, { text: 'Stickmaschine' }, { text: 'Lasercutter' }],
          note: 'Fangfrage, wir haben alle',
        },
        {
          kind: 'single',
          title: 'Welches ist der meistverbrauchte Tee im Labor?',
          time: 20,
          options: [
            { text: 'Pfefferminze' },
            { text: 'Kamille' },
            { text: 'Schwarzer Tee' },
            { text: 'Italienische Zitrone', correct: true },
          ],
          note: 'Italienische Zitrone natürlich',
        },
      ],
    },
    {
      title: 'Südkorea',
      questions: [
        {
          kind: 'single',
          title: 'Wie viele funktionierende Roboter hatten wir maximal in Korea?',
          time: 20,
          options: [{ text: '6' }, { text: '8', correct: true }, { text: '10' }, { text: '12' }],
        },
        {
          kind: 'single',
          title: 'Wie viele Kilo Tomaten hat Tim ungefähr in Korea gegessen?',
          time: 20,
          options: [{ text: 'Keine' }, { text: '3' }, { text: '10' }, { text: 'Unendlich', correct: true }],
        },
        {
          kind: 'single',
          title: 'Was wurde an jeder Bahnstation gemacht?',
          time: 25,
          options: [
            { text: 'Sicherheitspläne begutachtet' },
            { text: 'Lautstark über Tigers beschwert' },
            { text: 'Spaßgetränke aus den Automaten bewertet', correct: true },
          ],
          note: 'Spaßgetränke natürlich',
        },
        {
          kind: 'multiple',
          title: 'Was wurde bei der Einreise von der Bundespolizei beschlagnahmt?',
          time: 20,
          options: [
            { text: 'WD40', correct: true },
            { text: 'Silikonspray', correct: true },
          ],
          note: 'Alle :(',
        },
        {
          kind: 'single',
          title: 'Wieso sind wir beim Karaoke von Laden zu Laden gegangen?',
          time: 25,
          options: [
            { text: 'Schlechte Liederauswahl' },
            { text: 'Keine Zahlungsmöglichkeit' },
            { text: 'Echo nicht einstellbar', correct: true },
            { text: 'Keine Rasseln' },
          ],
        },
        {
          kind: 'single',
          title: 'Wie viele Maskottchen waren in Korea mit?',
          time: 20,
          options: [{ text: '1' }, { text: '2' }, { text: '3', correct: true }, { text: '4' }],
        },
        {
          kind: 'single',
          title: 'Wie viele Roboter sind durch den Dribbler gestorben?',
          time: 20,
          options: [{ text: '1' }, { text: '2', correct: true }, { text: '3' }, { text: '4' }],
          note: 'Wahrscheinlich 2',
        },
        {
          kind: 'single',
          title: 'Wie heißt die meistgenutzte Rolle in der Strategie in Korea?',
          time: 20,
          options: [{ text: 'Striker' }, { text: 'Goalie' }, { text: 'Rambo', correct: true }],
          note: 'Ramboooooo',
        },
        {
          kind: 'single',
          title: 'Wie viele Leute sind bei der TDP-Paper-Session zu uns gekommen, um Fragen zu stellen?',
          time: 20,
          options: [{ text: '0', correct: true }, { text: '1' }, { text: '5' }, { text: '10' }],
          note: '0 :(',
        },
        {
          kind: 'single',
          title: 'Was war das objektiv beste Essen in Korea?',
          time: 20,
          options: [
            { text: 'Kimchi' },
            { text: 'Korean Fried Chicken', correct: true },
            { text: 'Korean BBQ' },
            { text: 'Bibimbap' },
          ],
        },
      ],
    },
  ],
}

/** Fails fast on a quiz that could not be played. */
export function validateQuiz(quiz: Quiz): void {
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
