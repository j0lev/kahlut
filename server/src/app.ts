import { randomInt } from 'node:crypto'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import type { Ack, ClientToServer, HostAction, ServerToClient } from '../../shared/protocol.ts'
import { DEFAULT_TIMING, Game, type Send, type Timing } from './game.ts'
import { infoOf, QUIZZES, validateQuizzes, type Quiz } from './quiz.ts'

export type AppOptions = {
  /** The quizzes hosts can choose from; a new lobby starts with the first. */
  quizzes?: Quiz[]
  timing?: Timing
  /** If set, opening a lobby needs this password. */
  hostPassword?: string
  /** Allowed browser origins. Empty = any. */
  origins?: string[]
}

type SocketData = { pin?: string; role?: 'host' | 'player'; playerId?: string }

const MAX_GAMES = 200
const SWEEP_MS = 15_000
/** A game nobody hosts any more is closed after this long … */
const ORPHAN_MS = 30 * 60_000
/** … and every game after this long, whatever happens. */
const MAX_AGE_MS = 8 * 60 * 60_000

const fail = (error: string): Ack<never> => ({ ok: false, error })
const isFn = (f: unknown): f is (...args: never[]) => void => typeof f === 'function'

export function createApp(options: AppOptions = {}) {
  const quizzes = options.quizzes ?? QUIZZES
  const timing = options.timing ?? DEFAULT_TIMING
  const hostPassword = options.hostPassword ?? ''
  validateQuizzes(quizzes)
  const catalogue = quizzes.map(infoOf)

  const games = new Map<string, Game>()

  const http = createServer((req, res) => {
    const body = req.url === '/health' ? { ok: true, games: games.size } : { name: 'kahluht-server', ok: true }
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' })
    res.end(JSON.stringify(body))
  })

  const io = new Server<ClientToServer, ServerToClient, Record<string, never>, SocketData>(http, {
    cors: { origin: options.origins?.length ? options.origins : '*' },
    serveClient: false,
  })

  const send: Send = {
    state: (id, state) => void io.to(id).emit('state', state),
    kicked: (id) => void io.to(id).emit('kicked'),
    closed: (id) => void io.to(id).emit('closed'),
  }

  const newPin = (): string => {
    for (;;) {
      const pin = String(randomInt(100_000, 1_000_000))
      if (!games.has(pin)) return pin
    }
  }

  const closeGame = (game: Game) => {
    games.delete(game.pin)
    game.destroy()
  }

  io.on('connection', (socket) => {
    const game = () => games.get(socket.data.pin ?? '')

    /** A socket is in one game at a time, in one role. */
    const leaveCurrent = () => {
      game()?.detach(socket.id)
      socket.data = {}
    }

    socket.on('server:info', (ack) => {
      if (!isFn(ack)) return
      ack({ passwordRequired: hostPassword !== '', quizzes: catalogue })
    })

    socket.on('pin:check', (p, ack) => {
      if (!isFn(ack)) return
      const found = games.get(String(p?.pin ?? ''))
      if (!found) return ack(fail('Diese PIN gibt es nicht.'))
      if (!found.joinable) return ack(fail('Dieses Quiz nimmt niemanden mehr auf.'))
      ack({ ok: true })
    })

    socket.on('host:create', (p, ack) => {
      if (!isFn(ack)) return
      if (hostPassword && p?.password !== hostPassword) return ack(fail('Falsches Passwort.'))
      if (games.size >= MAX_GAMES) return ack(fail('Gerade sind zu viele Lobbys offen.'))
      leaveCurrent()
      const created = new Game(newPin(), quizzes[0]!, send, timing)
      games.set(created.pin, created)
      socket.data = { pin: created.pin, role: 'host' }
      ack({ ok: true, pin: created.pin, hostKey: created.hostKey })
      created.attachHost(socket.id)
    })

    socket.on('host:join', (p, ack) => {
      if (!isFn(ack)) return
      const found = games.get(String(p?.pin ?? ''))
      if (!found || found.hostKey !== p?.hostKey) return ack(fail('Diese Lobby gibt es nicht mehr.'))
      leaveCurrent()
      socket.data = { pin: found.pin, role: 'host' }
      ack({ ok: true })
      found.attachHost(socket.id)
    })

    socket.on('host:action', (action: HostAction) => {
      const current = game()
      if (!current || socket.data.role !== 'host' || typeof action?.type !== 'string') return
      if (action.type === 'close') return closeGame(current)
      if (action.type === 'quiz') {
        const chosen = quizzes.find((q) => q.id === action.id)
        if (chosen) current.useQuiz(chosen)
        return
      }
      current.act(action)
    })

    socket.on('player:join', (p, ack) => {
      if (!isFn(ack)) return
      const found = games.get(String(p?.pin ?? ''))
      if (!found) return ack(fail('Diese PIN gibt es nicht.'))
      leaveCurrent()
      const result = found.join(socket.id, p?.name)
      if (result.ok) socket.data = { pin: found.pin, role: 'player', playerId: result.playerId }
      ack(result)
    })

    socket.on('player:resume', (p, ack) => {
      if (!isFn(ack)) return
      const found = games.get(String(p?.pin ?? ''))
      if (!found) return ack(fail('Dieses Quiz gibt es nicht mehr.'))
      leaveCurrent()
      const result = found.resume(socket.id, p?.playerId, p?.playerKey)
      if (result.ok) socket.data = { pin: found.pin, role: 'player', playerId: p.playerId }
      ack(result)
    })

    socket.on('player:answer', (p, ack) => {
      const current = game()
      const reply = isFn(ack) ? ack : () => {}
      if (!current || socket.data.role !== 'player' || !socket.data.playerId) return reply(fail('Nicht im Spiel.'))
      reply(current.answer(socket.data.playerId, p?.index, p?.answer))
    })

    socket.on('player:leave', () => {
      if (socket.data.role === 'player' && socket.data.playerId) game()?.leave(socket.data.playerId)
      socket.data = {}
    })

    socket.on('disconnect', leaveCurrent)
  })

  const sweeper = setInterval(() => {
    const now = Date.now()
    for (const game of games.values()) {
      const orphaned = game.hostCount === 0 && now - game.hostSeenAt > ORPHAN_MS
      if (orphaned || now - game.createdAt > MAX_AGE_MS) closeGame(game)
      else game.sweep(now)
    }
  }, SWEEP_MS)
  sweeper.unref()

  const close = async () => {
    clearInterval(sweeper)
    for (const game of [...games.values()]) closeGame(game)
    await io.close()
  }

  return { http, io, games, close }
}
