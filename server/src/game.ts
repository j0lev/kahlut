import { randomBytes, randomInt } from 'node:crypto'
import type {
  Ack,
  Answer,
  ChapterView,
  HostAction,
  HostState,
  Phase,
  PlayerState,
  QuestionView,
  Standing,
  Stats,
  Verdict,
} from '../../shared/protocol.ts'
import { questionsOf, type Question, type Quiz } from './quiz.ts'
import { distance, grade, pointsFor, sanitize, solve, verdictOf, type Layout } from './scoring.ts'

export type Timing = {
  /** How long a question is shown before answers open. */
  introMs: number
  /** Extra time after the deadline in which answers already on their way still count. */
  graceMs: number
  /** Pause between the last answer coming in and the reveal. */
  allInMs: number
}

export const DEFAULT_TIMING: Timing = { introMs: 5000, graceMs: 700, allInMs: 600 }

const MAX_PLAYERS = 200
const MAX_NAME_LENGTH = 16
/** Players who drop out of the lobby are removed after this long. */
const LOBBY_GHOST_MS = 45_000

/** How a game reaches its sockets. Keeps the game logic free of socket.io. */
export type Send = {
  state(socketId: string, state: HostState | PlayerState): void
  kicked(socketId: string): void
  closed(socketId: string): void
}

type Player = {
  id: string
  key: string
  name: string
  order: number
  socketId: string | null
  disconnectedAt: number | null
  score: number
  rank: number
  prevRank: number | null
  gain: number
  streak: number
}

type Submission = { answer: Answer; points: number; verdict: Verdict }

const fail = (error: string): Ack<never> => ({ ok: false, error })
const token = () => randomBytes(18).toString('base64url')

function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const name = raw
    .normalize('NFKC')
    .replace(/\p{C}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  return [...name].slice(0, MAX_NAME_LENGTH).join('').trim()
}

function shuffled(n: number): Layout {
  const order = Array.from({ length: n }, (_, i) => i)
  do {
    for (let i = n - 1; i > 0; i--) {
      const j = randomInt(i + 1)
      ;[order[i], order[j]] = [order[j]!, order[i]!]
    }
  } while (n > 1 && order.every((v, i) => v === i))
  return order
}

export class Game {
  readonly pin: string
  readonly hostKey = token()
  readonly createdAt = Date.now()
  /** Last moment a host was connected; lets abandoned games be cleaned up. */
  hostSeenAt = Date.now()

  private quiz!: Quiz
  private questions: Question[] = []
  /** Where each chapter starts in `questions`, in order. */
  private chapterStarts: number[] = []
  private readonly send: Send
  private readonly timing: Timing

  private phase: Phase = 'lobby'
  private qIndex = -1
  private readonly players = new Map<string, Player>()
  private readonly hosts = new Set<string>()
  private readonly submissions = new Map<string, Submission>()
  private layouts: (Layout | null)[] = []
  private stats: Stats | null = null
  private startedAt = 0
  private endsAt: number | null = null
  private duration: number | null = null
  /** Deadline passed or everyone answered: the reveal is already scheduled. */
  private closing = false
  private timer: ReturnType<typeof setTimeout> | null = null
  private joined = 0

  constructor(pin: string, quiz: Quiz, send: Send, timing: Timing = DEFAULT_TIMING) {
    this.pin = pin
    this.send = send
    this.timing = timing
    this.load(quiz)
  }

  get quizId(): string {
    return this.quiz.id
  }

  /** Switches to another quiz. Only in the lobby, before anything was played. */
  useQuiz(quiz: Quiz): void {
    if (this.phase !== 'lobby' || quiz === this.quiz) return
    this.load(quiz)
    this.pushAll()
  }

  private load(quiz: Quiz): void {
    this.quiz = quiz
    this.questions = questionsOf(quiz)
    let first = 0
    this.chapterStarts = quiz.chapters.map((c) => {
      const start = first
      first += c.questions.length
      return start
    })
    this.dealLayouts()
  }

  get joinable(): boolean {
    return this.phase !== 'podium' && this.players.size < MAX_PLAYERS
  }

  get hostCount(): number {
    return this.hosts.size
  }

  // ── connections ────────────────────────────────────────────────────────────

  attachHost(socketId: string): void {
    this.hosts.add(socketId)
    this.hostSeenAt = Date.now()
    this.send.state(socketId, this.hostState())
  }

  join(socketId: string, rawName: unknown): Ack<{ playerId: string; playerKey: string }> {
    if (this.phase === 'podium') return fail('Dieses Quiz ist schon vorbei.')
    if (this.players.size >= MAX_PLAYERS) return fail('Die Lobby ist voll.')
    const name = cleanName(rawName)
    if (!name) return fail('Bitte gib einen Namen ein.')
    const key = name.toLocaleLowerCase('de')
    for (const p of this.players.values()) {
      if (p.name.toLocaleLowerCase('de') === key) return fail('Dieser Name ist schon vergeben.')
    }
    const player: Player = {
      id: token(),
      key: token(),
      name,
      order: this.joined++,
      socketId,
      disconnectedAt: null,
      score: 0,
      rank: 0,
      prevRank: null,
      gain: 0,
      streak: 0,
    }
    this.players.set(player.id, player)
    this.rerank()
    this.pushHosts()
    // Everyone in the lobby sees the head count; mid-game only the newcomer needs a state.
    if (this.phase === 'lobby') this.pushPlayers()
    else this.pushPlayer(player)
    return { ok: true, playerId: player.id, playerKey: player.key }
  }

  resume(socketId: string, playerId: unknown, playerKey: unknown): Ack {
    const player = typeof playerId === 'string' ? this.players.get(playerId) : undefined
    if (!player || player.key !== playerKey) return fail('Sitzung nicht gefunden.')
    player.socketId = socketId
    player.disconnectedAt = null
    this.pushPlayer(player)
    this.pushHosts()
    return { ok: true }
  }

  /** A socket went away. Players keep their seat and score so they can come back. */
  detach(socketId: string): void {
    if (this.hosts.delete(socketId)) {
      this.hostSeenAt = Date.now()
      return
    }
    for (const player of this.players.values()) {
      if (player.socketId !== socketId) continue
      player.socketId = null
      player.disconnectedAt = Date.now()
      this.pushHosts()
      this.closeIfAllIn()
    }
  }

  leave(playerId: string): void {
    if (!this.players.delete(playerId)) return
    this.submissions.delete(playerId)
    this.rerank()
    this.pushHosts()
    if (this.phase === 'lobby') this.pushPlayers()
    this.closeIfAllIn()
  }

  // ── players ────────────────────────────────────────────────────────────────

  answer(playerId: string, index: unknown, raw: unknown): Ack {
    const player = this.players.get(playerId)
    const q = this.current()
    if (!player || !q || this.phase !== 'answering' || index !== this.qIndex) return fail('Zu spät!')
    if (this.submissions.has(player.id)) return fail('Du hast schon geantwortet.')
    const answer = sanitize(q, raw)
    if (!answer) return fail('Ungültige Antwort.')

    const fraction = grade(q, this.layout(), answer)
    const elapsedShare = (Date.now() - this.startedAt) / (q.time * 1000)
    this.submissions.set(player.id, {
      answer,
      points: pointsFor(fraction, elapsedShare),
      verdict: verdictOf(fraction),
    })
    this.pushPlayer(player)
    this.pushHosts()
    this.closeIfAllIn()
    return { ok: true }
  }

  // ── host ───────────────────────────────────────────────────────────────────

  act(action: HostAction): void {
    switch (action.type) {
      case 'next':
        return this.next()
      case 'kick':
        return this.kick(action.playerId)
      case 'restart':
        return this.restart()
      case 'quiz':
      case 'close':
        return // handled by the registry, which owns the quizzes and the game's lifetime
    }
  }

  private next(): void {
    switch (this.phase) {
      case 'lobby':
        if (this.players.size > 0) this.advanceTo(0)
        return
      case 'chapter':
        return this.showQuestion(this.qIndex)
      case 'intro':
        return this.openAnswers()
      case 'answering':
        return this.reveal()
      case 'reveal':
        this.phase = this.qIndex + 1 < this.questions.length ? 'leaderboard' : 'podium'
        return this.pushAll()
      case 'leaderboard':
        return this.advanceTo(this.qIndex + 1)
      case 'podium':
        return
    }
  }

  private kick(playerId: unknown): void {
    const player = typeof playerId === 'string' ? this.players.get(playerId) : undefined
    if (!player) return
    if (player.socketId) this.send.kicked(player.socketId)
    this.leave(player.id)
  }

  private restart(): void {
    this.clearTimer()
    this.phase = 'lobby'
    this.qIndex = -1
    this.submissions.clear()
    this.stats = null
    this.endsAt = this.duration = null
    this.closing = false
    this.dealLayouts()
    for (const p of this.players.values()) {
      p.score = p.gain = p.streak = 0
      p.prevRank = null
    }
    this.rerank()
    this.pushAll()
  }

  // ── question flow ──────────────────────────────────────────────────────────

  /** Moves on to a question, by way of its chapter's title card if it opens a chapter. */
  private advanceTo(index: number): void {
    if (!this.chapterStarts.includes(index)) return this.showQuestion(index)
    this.clearTimer()
    this.qIndex = index
    this.phase = 'chapter'
    this.submissions.clear()
    this.stats = null
    this.closing = false
    this.endsAt = this.duration = null
    this.pushAll()
  }

  private showQuestion(index: number): void {
    this.qIndex = index
    this.phase = 'intro'
    this.submissions.clear()
    this.stats = null
    this.closing = false
    for (const p of this.players.values()) p.gain = 0
    this.countdown(this.timing.introMs, () => this.openAnswers())
    this.pushAll()
  }

  private openAnswers(): void {
    const q = this.current()
    if (!q || this.phase !== 'intro') return
    this.phase = 'answering'
    this.startedAt = Date.now()
    this.countdown(q.time * 1000, () => {
      this.closing = true
      this.timer = setTimeout(() => this.reveal(), this.timing.graceMs)
    })
    this.pushAll()
  }

  private closeIfAllIn(): void {
    if (this.phase !== 'answering' || this.closing) return
    const online = [...this.players.values()].filter((p) => p.socketId)
    if (online.length === 0 || !online.every((p) => this.submissions.has(p.id))) return
    this.closing = true
    this.clearTimer()
    this.timer = setTimeout(() => this.reveal(), this.timing.allInMs)
  }

  private reveal(): void {
    const q = this.current()
    if (!q || this.phase !== 'answering') return
    this.clearTimer()
    this.closing = false
    this.endsAt = this.duration = null

    const first = this.qIndex === 0
    for (const p of this.players.values()) {
      const sub = this.submissions.get(p.id)
      p.prevRank = first ? null : p.rank
      p.gain = sub?.points ?? 0
      p.score += p.gain
      p.streak = sub?.verdict === 'correct' ? p.streak + 1 : 0
    }
    this.rerank()
    this.stats = this.computeStats(q)
    this.phase = 'reveal'
    this.pushAll()
  }

  private computeStats(q: Question): Stats {
    const subs = [...this.submissions].map(([id, sub]) => ({ player: this.players.get(id), answer: sub.answer }))
    const solution = solve(q, this.layout())

    if (solution.kind === 'choice' && (q.kind === 'single' || q.kind === 'multiple')) {
      const counts = q.options.map(() => 0)
      let none = 0
      for (const { answer } of subs) {
        if (answer.kind !== 'choice') continue
        if (answer.picks.length === 0) none++
        for (const pick of answer.picks) counts[pick]!++
      }
      return { kind: 'choice', counts, none }
    }

    if (solution.kind === 'estimate') {
      const guesses = subs.flatMap(({ player, answer }) =>
        answer.kind === 'estimate' && player ? [{ name: player.name, value: answer.value }] : [],
      )
      const off = (g: { value: number }) => (q.kind === 'estimate' ? distance(q, g.value, solution.value) : 0)
      return {
        kind: 'estimate',
        guesses: guesses.map((g) => g.value).sort((a, b) => a - b),
        closest: [...guesses].sort((a, b) => off(a) - off(b)).slice(0, 3),
      }
    }

    // Matching and ordering both fill slots: who got which slot right, and who got all of them.
    const target = solution.kind === 'match' ? solution.pairs : solution.kind === 'order' ? solution.order : []
    const hits = target.map(() => 0)
    let perfect = 0
    for (const { answer } of subs) {
      const given = answer.kind === 'match' ? answer.pairs : answer.kind === 'order' ? answer.order : null
      if (!given) continue
      let right = 0
      target.forEach((want, slot) => {
        if (given[slot] !== want) return
        hits[slot]!++
        right++
      })
      if (right === target.length) perfect++
    }
    return { kind: solution.kind === 'order' ? 'order' : 'match', hits, perfect }
  }

  // ── housekeeping ───────────────────────────────────────────────────────────

  /** Called periodically: drops players who left the lobby and never came back. */
  sweep(now: number): void {
    if (this.phase !== 'lobby') return
    let removed = false
    for (const p of this.players.values()) {
      if (p.disconnectedAt === null || now - p.disconnectedAt < LOBBY_GHOST_MS) continue
      this.players.delete(p.id)
      removed = true
    }
    if (!removed) return
    this.rerank()
    this.pushAll()
  }

  /** Ends the game and tells everyone still connected. */
  destroy(): void {
    this.clearTimer()
    for (const id of this.hosts) this.send.closed(id)
    for (const p of this.players.values()) if (p.socketId) this.send.closed(p.socketId)
    this.hosts.clear()
    this.players.clear()
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }

  private countdown(ms: number, then: () => void): void {
    this.clearTimer()
    this.duration = ms
    this.endsAt = Date.now() + ms
    this.timer = setTimeout(then, ms)
  }

  private dealLayouts(): void {
    this.layouts = this.questions.map((q) =>
      q.kind === 'match' ? shuffled(q.pairs.length) : q.kind === 'order' ? shuffled(q.items.length) : null,
    )
  }

  private current(): Question | null {
    return this.questions[this.qIndex] ?? null
  }

  private layout(): Layout | null {
    return this.layouts[this.qIndex] ?? null
  }

  /** Competition ranking: equal scores share a rank, the next rank skips accordingly. */
  private rerank(): void {
    const sorted = [...this.players.values()].sort((a, b) => b.score - a.score || a.order - b.order)
    sorted.forEach((p, i) => {
      const above = sorted[i - 1]
      p.rank = above && above.score === p.score ? above.rank : i + 1
    })
  }

  // ── state ──────────────────────────────────────────────────────────────────

  /** Lobby and title card show no question: there is none yet, or it is still to be announced. */
  private get questionShown(): boolean {
    return this.phase !== 'lobby' && this.phase !== 'chapter'
  }

  private view(): QuestionView | null {
    const q = this.current()
    if (!q || !this.questionShown) return null
    const base = {
      index: this.qIndex,
      total: this.questions.length,
      title: q.title,
      image: q.image,
      timeLimit: q.time,
    }
    if (q.kind === 'estimate') {
      return {
        ...base,
        kind: 'estimate',
        min: q.min,
        max: q.max,
        step: q.step,
        scale: q.scale ?? 'linear',
        prefix: q.prefix,
        unit: q.unit,
      }
    }
    if (q.kind === 'match') {
      const layout = this.layout()!
      return {
        ...base,
        kind: 'match',
        left: q.pairs.map((p) => p.left),
        right: layout.map((pair) => q.pairs[pair]!.right),
      }
    }
    if (q.kind === 'order') {
      return {
        ...base,
        kind: 'order',
        items: this.layout()!.map((item) => q.items[item]!),
        ends: q.ends ?? ['zuerst', 'zuletzt'],
      }
    }
    return {
      ...base,
      kind: q.kind,
      options: q.options.map(({ text, image, audio }) => ({ text, image, audio })),
    }
  }

  private chapterView(): ChapterView | null {
    if (this.phase === 'lobby' || this.qIndex < 0) return null
    const index = this.chapterStarts.findLastIndex((start) => start <= this.qIndex)
    const chapter = this.quiz.chapters[index]
    if (!chapter) return null
    return {
      index,
      count: this.quiz.chapters.length,
      title: chapter.title,
      first: this.chapterStarts[index]!,
      size: chapter.questions.length,
    }
  }

  private base() {
    return {
      pin: this.pin,
      phase: this.phase,
      quizTitle: this.quiz.title,
      questionCount: this.questions.length,
      now: Date.now(),
      endsAt: this.endsAt,
      duration: this.duration,
      chapter: this.chapterView(),
      question: this.view(),
    }
  }

  private standing(p: Player): Standing {
    return {
      id: p.id,
      name: p.name,
      score: p.score,
      rank: p.rank,
      prevRank: p.prevRank,
      gain: p.gain,
      streak: p.streak,
      connected: p.socketId !== null,
    }
  }

  private standings(): Standing[] {
    return [...this.players.values()]
      .sort((a, b) => a.rank - b.rank || a.order - b.order)
      .map((p) => this.standing(p))
  }

  private hostState(): HostState {
    const q = this.current()
    return {
      role: 'host',
      ...this.base(),
      quizId: this.quiz.id,
      players: this.standings(),
      answered: this.submissions.size,
      solution: q && this.questionShown ? solve(q, this.layout()) : null,
      note: q && this.questionShown ? (q.note ?? null) : null,
      stats: this.stats,
    }
  }

  private playerState(p: Player): PlayerState {
    const q = this.current()
    const sub = this.submissions.get(p.id)
    const revealed = q !== null && (this.phase === 'reveal' || this.phase === 'leaderboard' || this.phase === 'podium')

    let ahead: PlayerState['ahead'] = null
    if (revealed) {
      for (const other of this.players.values()) {
        const gap = other.score - p.score
        if (gap > 0 && (!ahead || gap < ahead.gap)) ahead = { name: other.name, gap }
      }
    }

    return {
      role: 'player',
      ...this.base(),
      me: this.standing(p),
      playerCount: this.players.size,
      submitted: this.questionShown ? (sub?.answer ?? null) : null,
      result: revealed ? { verdict: sub?.verdict ?? 'none', points: sub?.points ?? 0 } : null,
      solution: revealed ? solve(q, this.layout()) : null,
      note: revealed ? (q.note ?? null) : null,
      ahead,
      podium:
        this.phase === 'podium'
          ? this.standings()
              .slice(0, 3)
              .map(({ name, score }) => ({ name, score }))
          : null,
    }
  }

  private pushPlayer(p: Player): void {
    if (p.socketId) this.send.state(p.socketId, this.playerState(p))
  }

  private pushPlayers(): void {
    for (const p of this.players.values()) this.pushPlayer(p)
  }

  private pushHosts(): void {
    if (this.hosts.size === 0) return
    const state = this.hostState()
    for (const id of this.hosts) this.send.state(id, state)
  }

  private pushAll(): void {
    this.pushHosts()
    this.pushPlayers()
  }
}
