import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import type { ChapterView, ChoiceView, HostState, OrderView, QuestionView, Standing } from '../../../shared/protocol.ts'
import { ChapterTitle, Confetti, Fuse, Qr, Seconds, Stage, Wordmark, type Tone } from '../components/Bits.tsx'
import { Bot } from '../components/Bot.tsx'
import { Gauge } from '../components/Gauge.tsx'
import { Cog, Glyph, Icon, type IconName } from '../components/Glyphs.tsx'
import { mediaOf, Tile } from '../components/Tile.tsx'
import { Wiring } from '../components/Wiring.tsx'
import { playSequence, stopClip } from '../lib/clips.ts'
import { act, chapterDone, nextLabel } from '../lib/host.ts'
import { jukebox, useMuted } from '../lib/jukebox.ts'
import { hostSession, joinUrl, PUBLIC_URL, type HostSession } from '../lib/session.ts'
import { socket, useConnected, useGameEnd, useGameState, useOnConnect } from '../lib/socket.ts'
import { fmt, KIND_HINT, KIND_LABEL, navigate, useCountUp, useRemaining } from '../lib/util.ts'

/** The host opens this window with the lobby's key in the URL fragment; a reload finds it in storage. */
function readSession(): HostSession | null {
  const fromLink = location.hash.match(/^#(\d{6})\.([\w-]+)$/)
  if (!fromLink) return hostSession.get()
  const session = { pin: fromLink[1]!, hostKey: fromLink[2]! }
  hostSession.set(session)
  // The key should not sit in the address bar of a window that is about to be projected.
  history.replaceState(null, '', location.pathname)
  return session
}

function toggleFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen?.().catch(() => {})
}

/** Buttons on the presentation give up focus after a click, so that Space keeps meaning "next". */
const unfocused = (run: () => void) => (e: MouseEvent<HTMLButtonElement>) => {
  e.currentTarget.blur()
  run()
}

const TONES: Record<HostState['phase'], Tone> = {
  lobby: 'blue',
  chapter: 'blue',
  intro: 'ink',
  answering: 'ink',
  reveal: 'ink',
  leaderboard: 'blue',
  podium: 'blue',
}

/** Presentation mode: the big picture for the whiteboard. Read-mostly; Space advances the quiz. */
export function Screen() {
  const [session] = useState(readSession)
  const [started, setStarted] = useState(false)
  const [lost, setLost] = useState(false)
  const state = useGameState('host')
  const connected = useConnected()
  const muted = useMuted()
  const lastNext = useRef(0)

  useOnConnect(() => {
    if (!session) return
    socket.emit('host:join', session, (reply) => {
      if (!reply.ok) setLost(true)
    })
  })
  useGameEnd(() => setLost(true))

  const label = state ? nextLabel(state) : null
  const next = () => {
    // A bouncing clicker must not skip two steps at once.
    if (!label || performance.now() - lastNext.current < 500) return
    lastNext.current = performance.now()
    act({ type: 'next' })
  }

  const nextRef = useRef(next)
  nextRef.current = next
  const startedRef = useRef(started)
  startedRef.current = started
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Until the curtain is up, keys belong to its buttons.
      if (!startedRef.current || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if ([' ', 'Enter', 'ArrowRight', 'PageDown'].includes(e.key)) {
        e.preventDefault()
        nextRef.current()
      } else if (e.key.toLowerCase() === 'f') toggleFullscreen()
      else if (e.key.toLowerCase() === 'm') jukebox.toggleMute()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  // ── soundtrack ──
  const phase = state?.phase
  const question = state?.question ?? null
  const clips = question && (question.kind === 'single' || question.kind === 'multiple') ? question.options.flatMap((o) => o.audio ?? []) : []
  const hasClips = clips.length > 0
  useEffect(() => {
    if (!phase) return
    if (phase === 'lobby') jukebox.play('lobby')
    else if (phase === 'chapter') {
      jukebox.play(null)
      jukebox.chapter(state?.chapter?.title.split(/\s+/).filter(Boolean).length ?? 1)
    } else if (phase === 'intro') {
      jukebox.play(null)
      jukebox.whoosh()
    } else if (phase === 'answering') {
      // Sound questions get silence – and their clips played once through, in order.
      jukebox.play(hasClips ? null : 'think')
      if (hasClips) void playSequence(clips)
    } else if (phase === 'reveal') {
      jukebox.play(null)
      jukebox.reveal()
    } else if (phase === 'leaderboard') {
      jukebox.play('lobby')
      jukebox.whoosh()
    } else jukebox.play(null)
    return stopClip
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, question?.index])

  useEffect(() => () => jukebox.play(null), [])

  const crowd = state?.players.length ?? 0
  const lastCrowd = useRef(crowd)
  useEffect(() => {
    if (phase === 'lobby' && crowd > lastCrowd.current) jukebox.join()
    lastCrowd.current = crowd
  }, [crowd, phase])

  if (!session || lost) {
    return (
      <Stage tone="ink" className="screen">
        <div className="curtain">
          <div className="panel curtain__card">
            <Wordmark />
            <h1>{lost ? 'Lobby geschlossen' : 'Keine Lobby gefunden'}</h1>
            <p>Die Präsentation gehört zu einer offenen Lobby. Öffne sie aus der Host-Zentrale.</p>
            <button className="btn btn--blue btn--big" onClick={() => navigate('/host')}>
              Zur Host-Zentrale
            </button>
          </div>
        </div>
      </Stage>
    )
  }

  const begin = (fullscreen: boolean) => {
    jukebox.unlock()
    if (fullscreen && !document.fullscreenElement) toggleFullscreen()
    setStarted(true)
  }

  return (
    <Stage tone={state ? TONES[state.phase] : 'blue'} className="screen">
      <header className="screen__bar">
        <Wordmark />
        {state && state.phase !== 'lobby' && (
          <span className="screen__join">
            {PUBLIC_URL.replace(/^https?:\/\//, '')} <i>·</i> PIN <b>{state.pin}</b>
          </span>
        )}
        <span className="screen__tools">
          {!connected && <span className="pill">Verbindung weg …</span>}
          {state && (
            <span className="screen__crowd">
              <Icon name="users" />
              {state.players.length}
            </span>
          )}
          <button onClick={unfocused(() => jukebox.toggleMute())} aria-label={muted ? 'Ton an' : 'Ton aus'} title="Ton (M)">
            <Icon name={muted ? 'muted' : 'sound'} />
          </button>
          <button onClick={unfocused(toggleFullscreen)} aria-label="Vollbild" title="Vollbild (F)">
            <Icon name="expand" />
          </button>
        </span>
      </header>

      {state?.phase === 'lobby' && <Lobby state={state} />}
      {state?.phase === 'chapter' && state.chapter && <ChapterCard key={state.chapter.index} chapter={state.chapter} />}
      {state && question && (state.phase === 'intro' || state.phase === 'answering' || state.phase === 'reveal') && (
        <Question key={`${question.index}-${state.phase === 'intro' ? 'intro' : 'play'}`} state={state} q={question} />
      )}
      {state?.phase === 'leaderboard' && <Leaderboard key={`board-${question?.index}`} state={state} />}
      {state?.phase === 'podium' && <Podium players={state.players} />}

      {label && (
        <button className="screen__next" onClick={unfocused(next)}>
          <kbd>Leertaste</kbd>
          {label}
          <Icon name="next" />
        </button>
      )}

      {!started && (
        <div className="curtain">
          <div className="panel curtain__card">
            <Wordmark />
            <h1>Präsentation</h1>
            <p>Zieh dieses Fenster aufs Whiteboard und starte dann. Ton und Vollbild brauchen einen Klick von dir.</p>
            <button className="btn btn--go btn--big" onClick={() => begin(true)} autoFocus>
              Im Vollbild starten
            </button>
            <button className="link" onClick={() => begin(false)}>
              Ohne Vollbild starten
            </button>
            <ul className="curtain__keys">
              <li>
                <kbd>Leertaste</kbd> weiter
              </li>
              <li>
                <kbd>F</kbd> Vollbild
              </li>
              <li>
                <kbd>M</kbd> Ton
              </li>
            </ul>
          </div>
        </div>
      )}
    </Stage>
  )
}

// ── Lobby ────────────────────────────────────────────────────────────────────

function Lobby({ state }: { state: HostState }) {
  const count = state.players.length
  const density = count > 60 ? 'packed' : count > 24 ? 'busy' : 'calm'
  return (
    <main className="scene lobby">
      <section className="lobby__join">
        <div className="lobby__how">
          <p className="tag">{state.quizTitle}</p>
          <ol className="lobby__steps">
            <li>
              <b>1</b>
              <span>
                QR-Code scannen oder <em>{PUBLIC_URL.replace(/^https?:\/\//, '')}</em> öffnen
              </span>
            </li>
            <li>
              <b>2</b>
              <span>Spiel-PIN eingeben</span>
            </li>
          </ol>
          <div className="pin" aria-label={`Spiel-PIN ${state.pin}`}>
            {[...state.pin].map((digit, i) => (
              <span key={i} style={{ '--i': i } as CSSProperties}>
                {digit}
              </span>
            ))}
          </div>
        </div>
        <div className="lobby__qr">
          <Qr value={joinUrl(state.pin)} />
          <i className="lobby__mark lobby__mark--tl" />
          <i className="lobby__mark lobby__mark--br" />
        </div>
      </section>

      <section className="lobby__crowd" data-density={density}>
        <h2 className="lobby__count">
          <b key={count}>{count}</b>
          {count === 1 ? 'Bot am Start' : 'Bots am Start'}
        </h2>
        {count === 0 ? (
          <p className="lobby__empty">Wer traut sich zuerst?</p>
        ) : (
          <ul className="crowd">
            {state.players.map((p) => (
              <li key={p.id} className="crowd__bot" data-offline={!p.connected || undefined}>
                <Bot name={p.name} alive />
                <span>{p.name}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

// ── Chapter ──────────────────────────────────────────────────────────────────

/**
 * The title card in front of a chapter, drawn like a blueprint: the number is plotted as an outline and
 * hatched like a cross-section, the title words land as keycaps, a dimension line measures the chapter.
 */
function ChapterCard({ chapter }: { chapter: ChapterView }) {
  const n = chapter.index + 1
  const digits = String(n).length
  return (
    <main className="scene chapter">
      <div className="chapter__mark">
        <Cog className="chapter__cog" teeth={12} />
        <svg className="chapter__numeral" viewBox={`0 0 ${40 + digits * 180} 250`} aria-hidden="true">
          <defs>
            <pattern id="chapter-hatch" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="5" height="16" />
            </pattern>
          </defs>
          <text x="50%" y="222" textAnchor="middle">
            {n}
          </text>
        </svg>
      </div>
      <div className="chapter__body">
        <p className="chapter__kicker">
          <b>Kapitel {n}</b> <i>von {chapter.count}</i>
        </p>
        <ChapterTitle title={chapter.title} className="chapter__title" />
        <div className="chapter__dim">
          <i className="chapter__line chapter__line--from" />
          <span>
            {chapter.size} {chapter.size === 1 ? 'Frage' : 'Fragen'}
          </span>
          <i className="chapter__line chapter__line--to" />
        </div>
      </div>
    </main>
  )
}

// ── Question ─────────────────────────────────────────────────────────────────

const KIND_ICON: Record<QuestionView['kind'], IconName> = {
  single: 'check',
  multiple: 'list',
  estimate: 'target',
  match: 'plug',
  order: 'sort',
}

function Question({ state, q }: { state: HostState; q: QuestionView }) {
  const { phase } = state
  const seconds = Math.ceil(useRemaining(phase === 'answering' ? state.endsAt : null) / 1000)

  useEffect(() => {
    if (phase !== 'answering') return
    if (seconds === 0) jukebox.timeUp()
    else if (seconds <= 5) jukebox.tick(seconds <= 3)
  }, [seconds, phase])

  const size = q.title.length > 90 ? 's' : q.title.length > 48 ? 'm' : 'l'

  return (
    <main className="scene q" data-phase={phase} data-kind={q.kind}>
      <div className="q__meta">
        <span className="pill pill--strong">
          Frage {q.index + 1}
          <i>/{q.total}</i>
        </span>
        {state.chapter && <span className="pill q__chapter">{state.chapter.title}</span>}
        <span className="pill">
          <Icon name={KIND_ICON[q.kind]} />
          {KIND_LABEL[q.kind]}
        </span>
        <span className="q__gap" />
        {phase !== 'intro' && (
          <span className="pill q__answered">
            <Icon name="users" />
            <b key={state.answered}>{state.answered}</b>
            <i>/{state.players.length}</i>
          </span>
        )}
        {phase === 'answering' && (
          <span className="q__clock">
            <Seconds endsAt={state.endsAt} />
          </span>
        )}
      </div>

      {phase !== 'reveal' && <Fuse endsAt={state.endsAt} duration={state.duration} calm={phase === 'intro'} />}

      <h1 className="q__title" data-size={size}>
        {q.title}
      </h1>

      {phase === 'intro' ? (
        <p className="q__hint">{KIND_HINT[q.kind]}</p>
      ) : q.kind === 'estimate' ? (
        <>
          <Gauge
            q={q}
            stats={phase === 'reveal' && state.stats?.kind === 'estimate' ? state.stats : null}
            answer={phase === 'reveal' && state.solution?.kind === 'estimate' ? state.solution.value : null}
          />
          {phase === 'reveal' && state.note && <Note text={state.note} />}
        </>
      ) : q.kind === 'match' ? (
        <div className="q__wiring">
          <Wiring
            left={q.left}
            right={q.right}
            pairs={phase === 'reveal' && state.solution?.kind === 'match' ? state.solution.pairs : q.left.map(() => -1)}
            hits={phase === 'reveal' && state.stats?.kind === 'match' ? { counts: state.stats.hits, of: state.answered } : undefined}
          />
          {phase === 'reveal' && state.stats?.kind === 'match' && (
            <p className="q__verdict">
              <b>{state.stats.perfect}</b> von {state.players.length} haben alles richtig verkabelt
            </p>
          )}
          {phase === 'reveal' && state.note && <Note text={state.note} />}
        </div>
      ) : q.kind === 'order' ? (
        <Order q={q} state={state} />
      ) : (
        <Choice q={q} state={state} />
      )}
    </main>
  )
}

function Choice({ q, state }: { q: ChoiceView; state: HostState }) {
  const revealed = state.phase === 'reveal'
  const right = state.solution?.kind === 'choice' ? state.solution.picks : []
  const counts = state.stats?.kind === 'choice' ? state.stats.counts : null
  const none = state.stats?.kind === 'choice' ? state.stats.none : 0
  // The "none of these" column shows up when someone chose it, or when it was the right answer.
  const noneColumn = q.kind === 'multiple' && (none > 0 || (state.solution?.kind === 'choice' && right.length === 0))
  const most = Math.max(1, none, ...(counts ?? []))

  return (
    <div
      className="choice"
      data-media={mediaOf(q.options[0] ?? {})}
      data-count={q.options.length}
      data-long={q.options.some((o) => (o.text?.length ?? 0) > 28) || undefined}
    >
      {q.image && !revealed && <img className="choice__image" src={q.image} alt="" />}

      {revealed && counts && (
        <div className="chart" data-cols={q.options.length + (noneColumn ? 1 : 0)}>
          {q.options.map((_, i) => (
            <div
              key={i}
              className="chart__col"
              data-slot={i % 6}
              data-right={right.includes(i) || undefined}
              style={{ '--i': i, '--share': (counts[i] ?? 0) / most } as CSSProperties}
            >
              <b className="chart__count">{counts[i] ?? 0}</b>
              <span className="chart__bar" />
              <span className="chart__foot">
                <Glyph slot={i} />
                {right.includes(i) && <Icon name="check" />}
              </span>
            </div>
          ))}
          {noneColumn && (
            <div
              className="chart__col chart__col--none"
              data-right={right.length === 0 || undefined}
              style={{ '--i': q.options.length, '--share': none / most } as CSSProperties}
            >
              <b className="chart__count">{none}</b>
              <span className="chart__bar" />
              <span className="chart__foot">
                Keine
                {right.length === 0 && <Icon name="check" />}
              </span>
            </div>
          )}
          {state.note && <Note text={state.note} />}
        </div>
      )}

      <div className="choice__tiles">
        {q.options.map((option, i) => (
          <Tile
            key={i}
            slot={i}
            content={option}
            mark={revealed ? (right.includes(i) ? 'right' : 'faded') : undefined}
            style={{ '--i': i } as CSSProperties}
          />
        ))}
      </div>
    </div>
  )
}

function Order({ q, state }: { q: OrderView; state: HostState }) {
  const solution = state.phase === 'reveal' && state.solution?.kind === 'order' ? state.solution.order : null
  const hits = state.stats?.kind === 'order' ? state.stats.hits : null
  // Until the reveal the items stand as the players got them; then they line up in the right order.
  const rows = solution ?? q.items.map((_, i) => i)

  return (
    <div className="order" data-revealed={solution ? true : undefined}>
      <div className="order__list">
        {solution ? (
          <span className="order__end">{q.ends[0]}</span>
        ) : (
          <p className="order__how">
            Sortiert wird am Handy: von <b>{q.ends[0]}</b> bis <b>{q.ends[1]}</b>
          </p>
        )}
        <ol key={solution ? 'solved' : 'shown'} data-count={rows.length}>
          {rows.map((item, place) => (
            <li key={item} style={{ '--i': place } as CSSProperties}>
              <Tile
                slot={item}
                content={q.items[item]!}
                mark={solution ? 'right' : undefined}
                place={solution ? place + 1 : undefined}
              />
              {solution && hits && (
                <span className="order__hits">
                  <b>{hits[place] ?? 0}</b>/{state.answered}
                </span>
              )}
            </li>
          ))}
        </ol>
        {solution && <span className="order__end">{q.ends[1]}</span>}
      </div>
      {solution && state.note && <Note text={state.note} />}
    </div>
  )
}

/** The quiz robot's comment on the solution, in a speech bubble. */
function Note({ text }: { text: string }) {
  return (
    <aside className="note" data-size={text.length > 40 ? 's' : undefined}>
      <Bot name="kahluht" alive />
      <p>{text}</p>
    </aside>
  )
}

// ── Leaderboard ──────────────────────────────────────────────────────────────

const BOARD_ROWS = 5

function Leaderboard({ state }: { state: HostState }) {
  const top = state.players.slice(0, BOARD_ROWS)
  // Rows start in the order of the previous ranking and then slide to where they stand now.
  const before = [...top].sort((a, b) => (a.prevRank ?? a.rank) - (b.prevRank ?? b.rank))
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setSettled(true), 1100)
    return () => clearTimeout(id)
  }, [])

  return (
    <main className="scene board">
      <h1 className="board__title">Rangliste</h1>
      {state.question && (
        <p className="tag">
          {chapterDone(state) && state.chapter ? `Kapitel ${state.chapter.index + 1} geschafft · ` : ''}
          nach Frage {state.question.index + 1} von {state.question.total}
        </p>
      )}
      <div className="board__rows" style={{ '--rows': top.length } as CSSProperties}>
        {top.map((_, i) => (
          <span key={i} className="board__rank" data-first={i === 0 || undefined} style={{ '--slot': i } as CSSProperties}>
            {top[i]!.rank}
          </span>
        ))}
        {top.map((p, now) => (
          <BoardRow key={p.id} player={p} slot={settled ? now : before.indexOf(p)} first={settled && now === 0} />
        ))}
      </div>
    </main>
  )
}

function BoardRow({ player, slot, first }: { player: Standing; slot: number; first: boolean }) {
  const score = useCountUp(player.score, player.score - player.gain, 1000, 250)
  const moved = player.prevRank === null ? 0 : player.prevRank - player.rank
  return (
    <div className="board__row" data-first={first || undefined} style={{ '--slot': slot } as CSSProperties}>
      <Bot name={player.name} />
      <span className="board__name">{player.name}</span>
      {player.streak >= 3 && (
        <span className="board__streak">
          <Icon name="flame" />
          {player.streak}
        </span>
      )}
      {moved !== 0 && (
        <span className="board__move" data-up={moved > 0 || undefined}>
          {moved > 0 ? '▲' : '▼'} {Math.abs(moved)}
        </span>
      )}
      {player.gain > 0 && <span className="board__gain">+{fmt(player.gain)}</span>}
      <b className="board__score">{fmt(score)}</b>
    </div>
  )
}

// ── Podium ───────────────────────────────────────────────────────────────────

function Podium({ players }: { players: Standing[] }) {
  // Places are revealed from the bottom up: 3, 2, then the winner.
  const order = [2, 1, 0].filter((i) => players[i])
  const [shown, setShown] = useState(0)

  useEffect(() => {
    const timers: number[] = []
    let at = 700
    order.forEach((place, step) => {
      const roll = place === 0 ? 2.4 : 1.3
      timers.push(window.setTimeout(() => jukebox.drumroll(roll), at))
      at += roll * 1000
      timers.push(
        window.setTimeout(() => {
          setShown(step + 1)
          if (place === 0) jukebox.fanfare()
        }, at),
      )
      at += 900
    })
    return () => timers.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const visible = (place: number) => order.indexOf(place) < shown
  const done = shown >= order.length

  return (
    <main className="scene podium">
      <Confetti fire={done ? 1 : 0} />
      <h1 className="podium__title" data-done={done || undefined}>
        {done && players[0] ? `${players[0].name} gewinnt!` : 'Siegerehrung'}
      </h1>
      <div className="podium__steps">
        {[1, 0, 2].map((place) => {
          const p = players[place]
          if (!p) return <div key={place} className="podium__step" data-place={place + 1} data-empty />
          return (
            <div key={place} className="podium__step" data-place={place + 1} data-shown={visible(place) || undefined}>
              <div className="podium__who">
                <Bot name={p.name} alive />
                <b>{p.name}</b>
                <span>{fmt(p.score)} Punkte</span>
              </div>
              <div className="podium__block">
                <span>{place + 1}</span>
              </div>
            </div>
          )
        })}
      </div>
      {done && players.length > 3 && (
        <ol className="podium__rest" start={4}>
          {players.slice(3, 8).map((p) => (
            <li key={p.id}>
              <i>{p.rank}.</i> {p.name} <b>{fmt(p.score)}</b>
            </li>
          ))}
        </ol>
      )}
    </main>
  )
}
