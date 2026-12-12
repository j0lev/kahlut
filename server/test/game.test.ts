import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import { io, type Socket } from 'socket.io-client'
import type { ClientToServer, GameState, HostState, PlayerState, ServerToClient } from '../../shared/protocol.ts'
import { createApp } from '../src/app.ts'
import { QUIZZES, validateQuiz, validateQuizzes, type Question, type Quiz } from '../src/quiz.ts'
import { grade, sanitize } from '../src/scoring.ts'

type Client = Socket<ServerToClient, ClientToServer>

const quiz: Quiz = {
  id: 'test',
  title: 'Test',
  blurb: 'Alles einmal',
  chapters: [
    {
      title: 'Eins',
      questions: [
        { kind: 'single', title: 'q1', time: 5, options: [{ text: 'a' }, { text: 'b', correct: true }] },
        {
          kind: 'multiple',
          title: 'q2',
          time: 5,
          options: [{ text: 'a', correct: true }, { text: 'b' }, { text: 'c', correct: true }],
        },
        { kind: 'estimate', title: 'q3', time: 5, min: 0, max: 100, step: 1, answer: 50, tolerance: 20 },
      ],
    },
    {
      title: 'Zwei',
      questions: [
        {
          kind: 'match',
          title: 'q4',
          time: 5,
          pairs: [
            { left: { text: '1' }, right: { text: 'one' } },
            { left: { text: '2' }, right: { text: 'two' } },
            { left: { text: '3' }, right: { text: 'three' } },
          ],
        },
        { kind: 'single', title: 'q5', time: 0.25, options: [{ text: 'a', correct: true }, { text: 'b' }] },
      ],
    },
  ],
}

const TIMING = { introMs: 40, graceMs: 40, allInMs: 20 }
const app = createApp({ quizzes: [quiz], timing: TIMING })
let url = ''
const sockets: Client[] = []

before(async () => {
  await new Promise<void>((resolve) => app.http.listen(0, resolve))
  url = `http://localhost:${(app.http.address() as AddressInfo).port}`
})

after(async () => {
  for (const s of sockets) s.close()
  await app.close()
})

/** A connected client that remembers its latest state and can wait for one matching a condition. */
function connect<S extends GameState>(to = url) {
  const socket: Client = io(to, { transports: ['websocket'] })
  sockets.push(socket)
  let latest: S | null = null
  let waiters: { test: (s: S) => boolean; resolve: (s: S) => void }[] = []
  socket.on('state', (s) => {
    latest = s as S
    waiters = waiters.filter((w) => !(w.test(latest!) && (w.resolve(latest!), true)))
  })
  const until = (test: (s: S) => boolean, label: string) =>
    new Promise<S>((resolve, reject) => {
      if (latest && test(latest)) return resolve(latest)
      const timeout = setTimeout(() => reject(new Error(`timed out waiting for ${label}`)), 3000)
      waiters.push({ test, resolve: (s) => (clearTimeout(timeout), resolve(s)) })
    })
  return { socket, until, state: () => latest! }
}

test('the shipped quizzes are valid', () => {
  validateQuizzes(QUIZZES)
})

test('quiz mistakes are caught before a game starts', () => {
  const bare = { id: 't', title: 't', blurb: '' }
  const one = (q: Question): Quiz => ({ ...bare, chapters: [{ title: 'c', questions: [q] }] })
  assert.throws(() => validateQuiz({ ...bare, chapters: [] }), /no chapters/)
  assert.throws(() => validateQuiz({ ...bare, chapters: [{ title: 'c', questions: [] }] }), /no questions/)
  assert.throws(() => validateQuiz(one({ kind: 'order', title: 'x', time: 5, items: [{ text: 'a' }] })), /2–6 items/)
  assert.throws(() => validateQuizzes([quiz, { ...quiz, title: 'Kopie' }]), /share an id/)
  assert.throws(
    () => validateQuiz(one({ kind: 'single', title: 'x', time: 5, options: [{ text: 'a' }, { text: 'b' }] })),
    /exactly one correct/,
  )
  assert.throws(
    () =>
      validateQuiz(
        one({ kind: 'multiple', title: 'x', time: 5, noneCorrect: true, options: [{ text: 'a', correct: true }, { text: 'b' }] }),
      ),
    /cannot have a correct option/,
  )
  assert.throws(
    () => validateQuiz(one({ kind: 'single', title: 'x', time: 5, noneCorrect: true, options: [{ text: 'a' }, { text: 'b' }] })),
    /needs multiple choice/,
  )
  assert.throws(
    () => validateQuiz(one({ kind: 'estimate', title: 'x', time: 5, scale: 'log', min: 0, max: 10, step: 1, answer: 5, tolerance: 1 })),
    /positive min/,
  )
})

test('multiple choice can be sent with nothing picked, which scores only on a trick question', () => {
  const ordinary = quiz.chapters[0]!.questions[1]!
  const empty = sanitize(ordinary, { kind: 'choice', picks: [] })
  assert.deepEqual(empty, { kind: 'choice', picks: [] })
  assert.equal(grade(ordinary, null, empty!), 0)
  const trick: Question = { kind: 'multiple', title: 't', time: 5, noneCorrect: true, options: [{ text: 'a' }, { text: 'b' }] }
  assert.equal(grade(trick, null, empty!), 1)
  assert.equal(grade(trick, null, { kind: 'choice', picks: [1] }), 0)
})

test('a full game: every question type, scoring, ranking, resume and kick', async () => {
  const host = connect<HostState>()
  const created = await host.socket.emitWithAck('host:create', {})
  assert.ok(created.ok)
  const { pin, hostKey } = created
  assert.match(pin, /^\d{6}$/)

  // A second host connection (the presentation screen) joins with the key; a wrong key is refused.
  const screen = connect<HostState>()
  assert.equal((await screen.socket.emitWithAck('host:join', { pin, hostKey: 'nope' })).ok, false)
  assert.equal((await screen.socket.emitWithAck('host:join', { pin, hostKey })).ok, true)

  assert.equal((await host.socket.emitWithAck('pin:check', { pin: '000000' })).ok, false)
  assert.equal((await host.socket.emitWithAck('pin:check', { pin })).ok, true)

  const ada = connect<PlayerState>()
  const bob = connect<PlayerState>()
  const eve = connect<PlayerState>()
  const adaJoin = await ada.socket.emitWithAck('player:join', { pin, name: '  Ada  ' })
  assert.ok(adaJoin.ok)
  assert.equal((await bob.socket.emitWithAck('player:join', { pin, name: 'Bob' })).ok, true)
  assert.equal((await eve.socket.emitWithAck('player:join', { pin, name: 'ADA' })).ok, false, 'duplicate name')
  assert.equal((await eve.socket.emitWithAck('player:join', { pin, name: '   ' })).ok, false, 'empty name')
  const eveJoin = await eve.socket.emitWithAck('player:join', { pin, name: 'Eve' })
  assert.ok(eveJoin.ok)

  let lobby = await host.until((s) => s.players.length === 3, 'three players')
  assert.deepEqual(lobby.players.map((p) => p.name), ['Ada', 'Bob', 'Eve'])
  assert.equal(lobby.solution, null)

  // Kick Eve.
  host.socket.emit('host:action', { type: 'kick', playerId: lobby.players[2]!.id })
  await new Promise<void>((resolve) => eve.socket.once('kicked', resolve))
  lobby = await host.until((s) => s.players.length === 2, 'two players')

  // ── Chapter 1: its title card waits for the host, and gives nothing of the first question away ──
  host.socket.emit('host:action', { type: 'next' })
  const card = await ada.until((s) => s.phase === 'chapter', 'chapter card')
  assert.deepEqual(card.chapter, { index: 0, count: 2, title: 'Eins', first: 0, size: 3 })
  assert.equal(card.question, null)
  const hostCard = await host.until((s) => s.phase === 'chapter', 'host chapter card')
  assert.equal(hostCard.solution, null)
  assert.equal(hostCard.endsAt, null)

  // ── Q1 single ──
  host.socket.emit('host:action', { type: 'next' })
  const intro = await ada.until((s) => s.phase === 'intro', 'intro')
  assert.equal(intro.chapter?.title, 'Eins')
  assert.equal(intro.question?.kind, 'single')
  assert.equal(intro.solution, null, 'players never see the solution early')
  assert.ok(!JSON.stringify(intro).includes('correct'), 'no correctness flags leak to players')

  await ada.until((s) => s.phase === 'answering', 'answering opens by itself')
  assert.equal((await ada.socket.emitWithAck('player:answer', { index: 0, answer: { kind: 'choice', picks: [1] } })).ok, true)
  assert.equal(
    (await ada.socket.emitWithAck('player:answer', { index: 0, answer: { kind: 'choice', picks: [0] } })).ok,
    false,
    'no second answer',
  )
  assert.equal(
    (await bob.socket.emitWithAck('player:answer', { index: 0, answer: { kind: 'choice', picks: [0, 1] } })).ok,
    false,
    'single choice takes one pick',
  )
  assert.equal(
    (await bob.socket.emitWithAck('player:answer', { index: 0, answer: { kind: 'choice', picks: [] } })).ok,
    false,
    'single choice cannot be sent empty',
  )
  assert.equal((await bob.socket.emitWithAck('player:answer', { index: 0, answer: { kind: 'choice', picks: [0] } })).ok, true)

  // Everyone answered → reveal comes without the host.
  let adaR = await ada.until((s) => s.phase === 'reveal', 'reveal 1')
  let bobR = await bob.until((s) => s.phase === 'reveal', 'reveal 1')
  assert.equal(adaR.result?.verdict, 'correct')
  assert.ok(adaR.result!.points > 900 && adaR.result!.points <= 1000)
  assert.equal(bobR.result?.verdict, 'wrong')
  assert.equal(bobR.result?.points, 0)
  assert.deepEqual(adaR.solution, { kind: 'choice', picks: [1] })
  assert.deepEqual(bobR.ahead?.name, 'Ada')
  let hostR = await host.until((s) => s.phase === 'reveal', 'host reveal 1')
  assert.deepEqual(hostR.stats, { kind: 'choice', counts: [1, 1], none: 0 })
  assert.deepEqual(hostR.players.map((p) => [p.name, p.rank]), [['Ada', 1], ['Bob', 2]])
  assert.deepEqual((await screen.until((s) => s.phase === 'reveal', 'screen reveal')).stats, hostR.stats)

  // ── Q2 multiple: partial credit, wrong picks cancel right ones ──
  host.socket.emit('host:action', { type: 'next' })
  await host.until((s) => s.phase === 'leaderboard', 'leaderboard')
  host.socket.emit('host:action', { type: 'next' })
  await host.until((s) => s.phase === 'intro' && s.question?.index === 1, 'intro 2')
  host.socket.emit('host:action', { type: 'next' }) // skip the intro
  await bob.until((s) => s.phase === 'answering', 'answering 2')
  await ada.socket.emitWithAck('player:answer', { index: 1, answer: { kind: 'choice', picks: [0] } })
  await bob.socket.emitWithAck('player:answer', { index: 1, answer: { kind: 'choice', picks: [0, 1, 2] } })
  adaR = await ada.until((s) => s.phase === 'reveal', 'reveal 2')
  bobR = await bob.until((s) => s.phase === 'reveal', 'reveal 2')
  assert.equal(adaR.result?.verdict, 'partial')
  assert.ok(adaR.result!.points > 400 && adaR.result!.points <= 500)
  assert.equal(bobR.result?.verdict, 'partial')
  assert.equal(adaR.me.streak, 0)

  // ── Q3 estimate ──
  const toAnswering = async (index: number) => {
    host.socket.emit('host:action', { type: 'next' })
    await host.until((s) => s.phase === 'leaderboard', 'leaderboard')
    host.socket.emit('host:action', { type: 'next' })
    const coming = await host.until((s) => s.phase === 'chapter' || s.question?.index === index, `question ${index + 1}`)
    if (coming.phase === 'chapter') host.socket.emit('host:action', { type: 'next' })
    return ada.until((s) => s.phase === 'answering' && s.question?.index === index, `answering ${index + 1}`)
  }
  await toAnswering(2)
  await ada.socket.emitWithAck('player:answer', { index: 2, answer: { kind: 'estimate', value: 50 } })
  await bob.socket.emitWithAck('player:answer', { index: 2, answer: { kind: 'estimate', value: 9999 } })
  adaR = await ada.until((s) => s.phase === 'reveal', 'reveal 3')
  bobR = await bob.until((s) => s.phase === 'reveal', 'reveal 3')
  assert.equal(adaR.result?.verdict, 'correct')
  assert.equal(bobR.result?.verdict, 'wrong')
  assert.deepEqual(bobR.submitted, { kind: 'estimate', value: 100 }, 'guess is clamped to the range')
  hostR = await host.until((s) => s.phase === 'reveal', 'host reveal 3')
  assert.deepEqual(hostR.stats, {
    kind: 'estimate',
    guesses: [50, 100],
    closest: [
      { name: 'Ada', value: 50 },
      { name: 'Bob', value: 100 },
    ],
  })

  // ── Q4 match, first of chapter 2, with a reconnect in the middle ──
  const q4 = await toAnswering(3)
  assert.equal(q4.question?.kind, 'match')
  assert.deepEqual(q4.chapter, { index: 1, count: 2, title: 'Zwei', first: 3, size: 2 })
  const solution = host.state().solution
  assert.ok(solution?.kind === 'match')
  assert.notDeepEqual(solution.pairs, [0, 1, 2], 'right column is shuffled')

  ada.socket.close()
  await host.until((s) => s.players.some((p) => p.name === 'Ada' && !p.connected), 'Ada offline')
  const ada2 = connect<PlayerState>()
  assert.equal((await ada2.socket.emitWithAck('player:resume', { pin, playerId: adaJoin.playerId, playerKey: 'x' })).ok, false)
  assert.equal(
    (await ada2.socket.emitWithAck('player:resume', { pin, playerId: adaJoin.playerId, playerKey: adaJoin.playerKey })).ok,
    true,
  )
  assert.equal((await ada2.until((s) => s.phase === 'answering', 'resumed')).me.name, 'Ada')

  await ada2.socket.emitWithAck('player:answer', { index: 3, answer: { kind: 'match', pairs: solution.pairs } })
  const oneRight = [solution.pairs[0]!, -1, -1]
  await bob.socket.emitWithAck('player:answer', { index: 3, answer: { kind: 'match', pairs: oneRight } })
  adaR = await ada2.until((s) => s.phase === 'reveal', 'reveal 4')
  bobR = await bob.until((s) => s.phase === 'reveal', 'reveal 4')
  assert.equal(adaR.result?.verdict, 'correct')
  assert.equal(bobR.result?.verdict, 'partial')
  assert.equal(adaR.me.streak, 2)
  hostR = await host.until((s) => s.phase === 'reveal', 'host reveal 4')
  assert.deepEqual(hostR.stats, { kind: 'match', hits: [2, 1, 1], perfect: 1 })

  // ── Q5: nobody answers, the clock runs out ──
  host.socket.emit('host:action', { type: 'next' })
  await host.until((s) => s.phase === 'leaderboard', 'leaderboard')
  host.socket.emit('host:action', { type: 'next' })
  bobR = await bob.until((s) => s.phase === 'reveal' && s.question?.index === 4, 'reveal by timeout')
  assert.equal(bobR.result?.verdict, 'none')

  // Last question → podium, no leaderboard in between.
  host.socket.emit('host:action', { type: 'next' })
  const podium = await ada2.until((s) => s.phase === 'podium', 'podium')
  assert.deepEqual(podium.podium?.map((p) => p.name), ['Ada', 'Bob'])
  assert.equal(podium.me.rank, 1)
  assert.equal((await host.socket.emitWithAck('pin:check', { pin })).ok, false, 'finished game is not joinable')

  // Restart keeps the players, resets the scores.
  host.socket.emit('host:action', { type: 'restart' })
  const again = await host.until((s) => s.phase === 'lobby', 'lobby again')
  assert.deepEqual(again.players.map((p) => [p.name, p.score]), [['Ada', 0], ['Bob', 0]])

  // Closing ends it for everyone.
  const closed = new Promise<void>((resolve) => bob.socket.once('closed', resolve))
  host.socket.emit('host:action', { type: 'close' })
  await closed
  assert.equal(app.games.size, 0)
})

test('opening a lobby can be password protected', async () => {
  const locked = createApp({ quizzes: [quiz], hostPassword: 'geheim' })
  await new Promise<void>((resolve) => locked.http.listen(0, resolve))
  const socket: Client = io(`http://localhost:${(locked.http.address() as AddressInfo).port}`, { transports: ['websocket'] })
  try {
    assert.equal((await socket.emitWithAck('server:info')).passwordRequired, true)
    assert.equal((await socket.emitWithAck('host:create', {})).ok, false)
    assert.equal((await socket.emitWithAck('host:create', { password: 'geheim' })).ok, true)
  } finally {
    socket.close()
    await locked.close()
  }
})

test('choosing a quiz in the lobby, trick questions, odds on a log scale, ordering and notes', async () => {
  const extras: Quiz = {
    id: 'extras',
    title: 'Extras',
    blurb: 'Sonderfälle',
    chapters: [
      {
        title: 'Nur eins',
        questions: [
          {
            kind: 'multiple',
            title: 'trick',
            time: 5,
            noneCorrect: true,
            options: [{ text: 'a' }, { text: 'b' }],
            note: 'Fangfrage',
          },
          {
            kind: 'estimate',
            title: 'odds',
            time: 5,
            scale: 'log',
            min: 1,
            max: 1_000_000,
            step: 1,
            prefix: '1/',
            answer: 1000,
            tolerance: 2,
          },
          {
            kind: 'order',
            title: 'order',
            time: 5,
            items: [{ text: 'erstens' }, { text: 'zweitens' }, { text: 'drittens' }, { text: 'viertens' }],
            ends: ['früh', 'spät'],
          },
        ],
      },
    ],
  }
  const other = createApp({ quizzes: [quiz, extras], timing: TIMING })
  await new Promise<void>((resolve) => other.http.listen(0, resolve))
  const to = `http://localhost:${(other.http.address() as AddressInfo).port}`
  try {
    const host = connect<HostState>(to)
    const created = await host.socket.emitWithAck('host:create', {})
    assert.ok(created.ok)
    const ada = connect<PlayerState>(to)
    const bob = connect<PlayerState>(to)
    assert.equal((await ada.socket.emitWithAck('player:join', { pin: created.pin, name: 'Ada' })).ok, true)
    assert.equal((await bob.socket.emitWithAck('player:join', { pin: created.pin, name: 'Bob' })).ok, true)
    await host.until((s) => s.players.length === 2, 'two players')

    // A lobby starts with the first quiz. While nobody plays yet, the host can pick another.
    const info = await host.socket.emitWithAck('server:info')
    assert.deepEqual(
      info.quizzes.map((q) => [q.id, q.title, q.questionCount]),
      [
        ['test', 'Test', 5],
        ['extras', 'Extras', 3],
      ],
    )
    assert.equal(host.state().quizId, 'test')
    host.socket.emit('host:action', { type: 'quiz', id: 'nope' })
    host.socket.emit('host:action', { type: 'quiz', id: 'extras' })
    await host.until((s) => s.quizId === 'extras', 'quiz switched')
    assert.equal((await ada.until((s) => s.quizTitle === 'Extras', 'players see the switch')).questionCount, 3)

    host.socket.emit('host:action', { type: 'next' })
    await host.until((s) => s.phase === 'chapter', 'chapter card')
    host.socket.emit('host:action', { type: 'quiz', id: 'test' })
    host.socket.emit('host:action', { type: 'next' })

    // The trick question: no option is right, so only picking nothing scores, and the note comes with the reveal.
    const asked = await ada.until((s) => s.phase === 'answering', 'answering 1')
    assert.ok(!JSON.stringify(asked).includes('Fangfrage'), 'players get the note only with the solution')
    assert.equal((await host.until((s) => s.phase === 'answering', 'host answering 1')).note, 'Fangfrage')
    await ada.socket.emitWithAck('player:answer', { index: 0, answer: { kind: 'choice', picks: [0, 1] } })
    assert.equal((await bob.socket.emitWithAck('player:answer', { index: 0, answer: { kind: 'choice', picks: [] } })).ok, true)
    const trick = await ada.until((s) => s.phase === 'reveal', 'reveal 1')
    assert.deepEqual(trick.result, { verdict: 'wrong', points: 0 })
    assert.deepEqual(trick.solution, { kind: 'choice', picks: [] })
    assert.equal(trick.note, 'Fangfrage')
    const spotted = await bob.until((s) => s.phase === 'reveal', 'reveal 1')
    assert.equal(spotted.result?.verdict, 'correct')
    assert.ok(spotted.result!.points > 500)
    assert.deepEqual(spotted.submitted, { kind: 'choice', picks: [] })
    const trickStats = (await host.until((s) => s.phase === 'reveal', 'host reveal 1')).stats
    assert.deepEqual(trickStats, { kind: 'choice', counts: [1, 1], none: 1 })

    // Odds: distance is counted in powers of ten, so 3000 is closer to 1000 than 100 is.
    host.socket.emit('host:action', { type: 'next' })
    await host.until((s) => s.phase === 'leaderboard', 'leaderboard')
    host.socket.emit('host:action', { type: 'next' })
    const odds = await ada.until((s) => s.phase === 'answering' && s.question?.index === 1, 'answering 2')
    assert.ok(odds.question?.kind === 'estimate')
    assert.equal(odds.question.scale, 'log')
    assert.equal(odds.question.prefix, '1/')
    await ada.socket.emitWithAck('player:answer', { index: 1, answer: { kind: 'estimate', value: 3000 } })
    await bob.socket.emitWithAck('player:answer', { index: 1, answer: { kind: 'estimate', value: 100 } })
    const adaOdds = await ada.until((s) => s.phase === 'podium' || s.phase === 'reveal', 'reveal 2')
    const bobOdds = await bob.until((s) => s.phase === 'reveal', 'reveal 2')
    assert.equal(adaOdds.result?.verdict, 'partial')
    assert.equal(bobOdds.result?.verdict, 'partial')
    assert.ok(adaOdds.result!.points > bobOdds.result!.points)
    assert.ok(bobOdds.result!.points > 250 && bobOdds.result!.points <= 500, 'one power of ten off with a tolerance of two: half')
    const stats = (await host.until((s) => s.phase === 'reveal' && s.question?.index === 1, 'host reveal 2')).stats
    assert.deepEqual(stats?.kind === 'estimate' && stats.closest.map((g) => g.name), ['Ada', 'Bob'])

    // Ordering: the items come shuffled, and every item in its right place is worth a share.
    host.socket.emit('host:action', { type: 'next' })
    await host.until((s) => s.phase === 'leaderboard', 'leaderboard 2')
    host.socket.emit('host:action', { type: 'next' })
    const sorting = await host.until((s) => s.phase === 'answering' && s.question?.index === 2, 'host answering 3')
    assert.equal(sorting.quizId, 'extras', 'no switching once the quiz runs')
    const shown = sorting.question
    const solution = sorting.solution
    assert.ok(shown?.kind === 'order' && solution?.kind === 'order')
    assert.deepEqual(shown.ends, ['früh', 'spät'])
    const right = solution.order
    assert.deepEqual(
      right.map((i) => shown.items[i]?.text),
      ['erstens', 'zweitens', 'drittens', 'viertens'],
    )
    assert.notDeepEqual(right, [0, 1, 2, 3], 'shown shuffled')
    const twice = [right[0]!, right[0]!, -1, -1]
    assert.equal((await ada.socket.emitWithAck('player:answer', { index: 2, answer: { kind: 'order', order: twice } })).ok, false)
    await ada.socket.emitWithAck('player:answer', { index: 2, answer: { kind: 'order', order: right } })
    const swapped = [right[0]!, right[1]!, right[3]!, right[2]!]
    await bob.socket.emitWithAck('player:answer', { index: 2, answer: { kind: 'order', order: swapped } })
    assert.equal((await ada.until((s) => s.phase === 'reveal' && s.question?.index === 2, 'reveal 3')).result?.verdict, 'correct')
    const bobSorted = await bob.until((s) => s.phase === 'reveal' && s.question?.index === 2, 'reveal 3')
    assert.equal(bobSorted.result?.verdict, 'partial')
    assert.ok(bobSorted.result!.points > 250 && bobSorted.result!.points <= 500, 'two of four places: half')
    assert.deepEqual(
      (await host.until((s) => s.phase === 'reveal' && s.question?.index === 2, 'host reveal 3')).stats,
      { kind: 'order', hits: [2, 2, 1, 1], perfect: 1 },
    )
  } finally {
    await other.close()
  }
})
