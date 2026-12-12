/**
 * Wire protocol between client and server.
 * Types only: nothing in this file exists at runtime, so both sides import it with `import type`.
 */

/** What an answer option (or one side of a matching pair) shows. Media paths are relative to the client origin. */
export type Content = { text?: string; image?: string; audio?: string }

/** 'chapter' is the title card in front of a chapter's first question; it stays until the host moves on. */
export type Phase = 'lobby' | 'chapter' | 'intro' | 'answering' | 'reveal' | 'leaderboard' | 'podium'

type QuestionBase = {
  index: number
  total: number
  title: string
  image?: string
  /** Seconds players have to answer. */
  timeLimit: number
}

export type ChoiceView = QuestionBase & { kind: 'single' | 'multiple'; options: Content[] }
export type EstimateView = QuestionBase & {
  kind: 'estimate'
  min: number
  max: number
  step: number
  /** 'log' gives every power of ten the same room, for odds and other values that span magnitudes. */
  scale: 'linear' | 'log'
  /** Written right before the number, e.g. '1/' for odds. */
  prefix?: string
  unit?: string
}
export type MatchView = QuestionBase & { kind: 'match'; left: Content[]; right: Content[] }
/** Items in shuffled order, to be put in the right one. ends: what the first and the last place stand for. */
export type OrderView = QuestionBase & { kind: 'order'; items: Content[]; ends: [string, string] }

/** A question as players may see it: no hint of the solution. */
export type QuestionView = ChoiceView | EstimateView | MatchView | OrderView

/** The chapter the current question belongs to. Questions are numbered across the whole quiz. */
export type ChapterView = {
  index: number
  count: number
  title: string
  /** Index of the chapter's first question, and how many questions it has. */
  first: number
  size: number
}

/** A player's answer. The solution of a question has the same shape. */
export type Answer =
  | { kind: 'choice'; picks: number[] }
  | { kind: 'estimate'; value: number }
  /** pairs[leftIndex] = position in the right column, -1 = not wired */
  | { kind: 'match'; pairs: number[] }
  /** order[place] = index of the item as shown, -1 = place still empty */
  | { kind: 'order'; order: number[] }

export type Verdict = 'correct' | 'partial' | 'wrong' | 'none'

export type Stats =
  /** none: answers sent with no option picked. */
  | { kind: 'choice'; counts: number[]; none: number }
  | { kind: 'estimate'; guesses: number[]; closest: { name: string; value: number }[] }
  /** hits[leftIndex] = players who wired that item correctly */
  | { kind: 'match'; hits: number[]; perfect: number }
  /** hits[place] = players who put the right item in that place */
  | { kind: 'order'; hits: number[]; perfect: number }

export type Standing = {
  id: string
  name: string
  score: number
  rank: number
  /** Rank before the current question was scored; null while there is nothing to compare with. */
  prevRank: number | null
  /** Points won with the current question. */
  gain: number
  streak: number
  connected: boolean
}

type StateBase = {
  pin: string
  phase: Phase
  quizTitle: string
  questionCount: number
  /** Server clock when this state was sent (ms). */
  now: number
  /** Server time at which the running countdown ends, and its full length (ms). */
  endsAt: number | null
  duration: number | null
  chapter: ChapterView | null
  /** The coming question while its chapter's title card is up is not shown yet: null. */
  question: QuestionView | null
}

export type HostState = StateBase & {
  role: 'host'
  /** Which of the server's quizzes this lobby plays. */
  quizId: string
  players: Standing[]
  answered: number
  solution: Answer | null
  /** Comment that goes with the solution: a punchline, the story behind it. */
  note: string | null
  stats: Stats | null
}

export type PlayerState = StateBase & {
  role: 'player'
  me: Standing
  playerCount: number
  submitted: Answer | null
  result: { verdict: Verdict; points: number } | null
  solution: Answer | null
  note: string | null
  /** The next player to overtake. */
  ahead: { name: string; gap: number } | null
  podium: { name: string; score: number }[] | null
}

export type GameState = HostState | PlayerState

export type HostAction =
  /** Advance: start the quiz, leave a chapter's title card, skip the intro, close answering, show the leaderboard, next question. */
  | { type: 'next' }
  | { type: 'kick'; playerId: string }
  /** Play another of the server's quizzes. Only in the lobby. */
  | { type: 'quiz'; id: string }
  /** Back to the lobby with the same PIN and players, scores reset. */
  | { type: 'restart' }
  | { type: 'close' }

export type Ack<T = unknown> = ({ ok: true } & T) | { ok: false; error: string }

/** One of the quizzes a host can choose from. */
export type QuizInfo = { id: string; title: string; blurb: string; questionCount: number; chapters: string[] }

export type ServerInfo = { passwordRequired: boolean; quizzes: QuizInfo[] }

export interface ClientToServer {
  'server:info': (ack: (info: ServerInfo) => void) => void
  'pin:check': (p: { pin: string }, ack: (r: Ack) => void) => void
  'host:create': (p: { password?: string }, ack: (r: Ack<{ pin: string; hostKey: string }>) => void) => void
  'host:join': (p: { pin: string; hostKey: string }, ack: (r: Ack) => void) => void
  'host:action': (a: HostAction) => void
  'player:join': (p: { pin: string; name: string }, ack: (r: Ack<{ playerId: string; playerKey: string }>) => void) => void
  'player:resume': (p: { pin: string; playerId: string; playerKey: string }, ack: (r: Ack) => void) => void
  'player:answer': (p: { index: number; answer: Answer }, ack: (r: Ack) => void) => void
  'player:leave': () => void
}

export interface ServerToClient {
  state: (s: GameState) => void
  kicked: () => void
  closed: () => void
}
