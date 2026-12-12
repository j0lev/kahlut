import { useState, type FormEvent } from 'react'
import type { ServerInfo } from '../../../shared/protocol.ts'
import { Seconds, Stage, Wordmark } from '../components/Bits.tsx'
import { Bot } from '../components/Bot.tsx'
import { Icon } from '../components/Glyphs.tsx'
import { act, nextLabel, openScreen, PHASE_LABEL, solutionText } from '../lib/host.ts'
import { hostSession, joinUrl, PUBLIC_URL } from '../lib/session.ts'
import { socket, useGameEnd, useGameState, useOnConnect } from '../lib/socket.ts'
import { fmt, KIND_LABEL, navigate } from '../lib/util.ts'

/** The host's control desk: opens the lobby, launches the presentation, drives the quiz. Works on a phone as a remote. */
export function Host() {
  const [session, setSession] = useState(hostSession.get)
  const [info, setInfo] = useState<ServerInfo | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [peek, setPeek] = useState(false)
  const [copied, setCopied] = useState(false)
  const live = useGameState('host')
  const state = session && live?.pin === session.pin ? live : null

  useOnConnect(() => {
    socket.emit('server:info', setInfo)
    const saved = hostSession.get()
    if (!saved) return
    socket.emit('host:join', saved, (reply) => {
      if (reply.ok) return
      hostSession.clear()
      setSession(null)
    })
  })

  useGameEnd(() => {
    hostSession.clear()
    setSession(null)
  })

  const create = (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    socket.timeout(10_000).emit('host:create', { password }, (err, reply) => {
      setBusy(false)
      if (err) return setError('Der Server antwortet gerade nicht.')
      if (!reply.ok) return setError(reply.error)
      const created = { pin: reply.pin, hostKey: reply.hostKey }
      hostSession.set(created)
      setSession(created)
      setError('')
      setPassword('')
    })
  }

  if (!session) {
    return (
      <Stage tone="ink" className="host host--start">
        <form className="panel host__start" onSubmit={create}>
          <Wordmark className="host__logo" />
          <p className="tag">Host-Zentrale</p>
          <h1>{info?.quizzes.length === 1 ? info.quizzes[0]!.title : 'Quiz-Abend'}</h1>
          <p className="host__sub">
            {!info
              ? 'Verbinde …'
              : info.quizzes.length === 1
                ? `${info.quizzes[0]!.questionCount} Fragen`
                : `${info.quizzes.length} Quizze zur Auswahl, welches läuft, entscheidest du in der Lobby`}{' '}
            · Du eröffnest eine Lobby, die anderen treten per QR-Code bei.
          </p>
          {info?.passwordRequired && (
            <input
              className="field"
              type="password"
              placeholder="Host-Passwort"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
          <button className="btn btn--blue btn--big" disabled={busy || !info}>
            Lobby eröffnen
            <Icon name="next" />
          </button>
          <p className="home__error" role="alert">
            {error}
          </p>
          <button type="button" className="link" onClick={() => navigate('/')}>
            Ich will nur mitspielen
          </button>
        </form>
      </Stage>
    )
  }

  const next = state ? nextLabel(state) : null
  const q = state?.question ?? null
  const players = state?.players ?? []

  const copy = () => {
    void navigator.clipboard?.writeText(joinUrl(session.pin)).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  const close = () => {
    if (confirm('Lobby wirklich schließen? Alle Spieler fliegen raus.')) act({ type: 'close' })
  }

  return (
    <Stage tone="ink" className="host">
      <header className="host__bar">
        <Wordmark className="host__logo" />
        <span className="tag">Host-Zentrale</span>
        <button className="link host__close" onClick={close}>
          Lobby schließen
        </button>
      </header>

      <div className="host__grid">
        <section className="panel host__join">
          <p className="tag">Spiel-PIN</p>
          <p className="host__pin">
            {session.pin.slice(0, 3)} {session.pin.slice(3)}
          </p>
          <button className="host__url" onClick={copy} title="Beitrittslink kopieren">
            <Icon name="copy" />
            {copied ? 'Link kopiert!' : `${PUBLIC_URL.replace(/^https?:\/\//, '')}/join/${session.pin}`}
          </button>
          <button className="btn btn--blue host__present" onClick={() => openScreen(session.pin, session.hostKey)}>
            <Icon name="screen" />
            Präsentation öffnen
          </button>
          <p className="host__note">
            Öffnet ein eigenes Fenster. Zieh es aufs Whiteboard und drück dort <kbd>F</kbd> für Vollbild. Weiter geht es
            hier – oder im Präsentationsfenster mit <kbd>Leertaste</kbd>.
          </p>
        </section>

        <section className="panel host__now">
          <p className="tag">{state ? PHASE_LABEL[state.phase] : 'Verbinde …'}</p>

          {state?.phase === 'lobby' && (
            <h2>
              {players.length === 0
                ? 'Noch niemand da. Zeig den QR-Code!'
                : `${players.length} ${players.length === 1 ? 'Spieler wartet' : 'Spieler warten'}`}
            </h2>
          )}

          {state?.phase === 'lobby' && info && info.quizzes.length > 1 && (
            <div className="host__quizzes" role="radiogroup" aria-label="Welches Quiz?">
              {info.quizzes.map((quiz) => (
                <button
                  key={quiz.id}
                  className="host__quiz"
                  role="radio"
                  aria-checked={state.quizId === quiz.id}
                  onClick={() => act({ type: 'quiz', id: quiz.id })}
                >
                  <b>{quiz.title}</b>
                  <span>{quiz.blurb}</span>
                  <small>
                    {quiz.questionCount} Fragen · {quiz.chapters.join(' · ')}
                  </small>
                </button>
              ))}
            </div>
          )}

          {state?.phase === 'chapter' && state.chapter && (
            <>
              <h2>
                <span className="host__qno">
                  Kapitel {state.chapter.index + 1}/{state.chapter.count}
                </span>
                {state.chapter.title}
              </h2>
              <p className="host__facts">
                <span className="pill">
                  {state.chapter.size} {state.chapter.size === 1 ? 'Frage' : 'Fragen'}
                </span>
              </p>
            </>
          )}

          {q && state && state.phase !== 'lobby' && state.phase !== 'podium' && (
            <>
              <h2>
                <span className="host__qno">
                  {q.index + 1}/{q.total}
                </span>
                {q.title}
              </h2>
              <p className="host__facts">
                {state.chapter && <span className="pill">{state.chapter.title}</span>}
                <span className="pill">{KIND_LABEL[q.kind]}</span>
                {state.phase === 'answering' && (
                  <span className="pill">
                    <Icon name="clock" />
                    <Seconds endsAt={state.endsAt} />
                  </span>
                )}
                {(state.phase === 'answering' || state.phase === 'reveal') && (
                  <span className="pill">
                    <Icon name="users" />
                    {state.answered}/{players.length} Antworten
                  </span>
                )}
              </p>
              {state.solution && (
                <button className="host__peek" onClick={() => setPeek(!peek)} aria-expanded={peek}>
                  <span className="tag">Lösung {peek ? 'verbergen' : 'ansehen'}</span>
                  {peek && <b>{solutionText(q, state.solution)}</b>}
                  {peek && state.note && <i>„{state.note}“</i>}
                </button>
              )}
            </>
          )}

          {state?.phase === 'podium' && <h2>{players[0] ? `${players[0].name} gewinnt!` : 'Geschafft!'}</h2>}

          <div className="host__actions">
            {state?.phase === 'podium' ? (
              <button className="btn btn--go btn--big" onClick={() => act({ type: 'restart' })}>
                Nochmal spielen
              </button>
            ) : (
              <button className="btn btn--go btn--big" disabled={!next} onClick={() => act({ type: 'next' })}>
                {next ?? 'Warte auf Spieler'}
                <Icon name="next" />
              </button>
            )}
          </div>
        </section>

        <section className="panel host__players">
          <p className="tag">
            {players.length} {players.length === 1 ? 'Spieler' : 'Spieler'}
          </p>
          {players.length === 0 ? (
            <p className="host__note">Wer beitritt, erscheint hier.</p>
          ) : (
            <ol className="roster">
              {players.map((p) => (
                <li key={p.id} data-offline={!p.connected || undefined}>
                  <span className="roster__rank">{state?.phase === 'lobby' ? '' : p.rank}</span>
                  <Bot name={p.name} />
                  <span className="roster__name">{p.name}</span>
                  {!p.connected && <span className="roster__off">offline</span>}
                  <span className="roster__score">{state?.phase === 'lobby' ? '' : fmt(p.score)}</span>
                  <button
                    className="roster__kick"
                    aria-label={`${p.name} entfernen`}
                    title="Entfernen"
                    onClick={() => act({ type: 'kick', playerId: p.id })}
                  >
                    <Icon name="cross" />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </Stage>
  )
}
