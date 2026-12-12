import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type {
  Answer,
  ChoiceView,
  Content,
  EstimateView,
  MatchView,
  OrderView,
  PlayerState,
  QuestionView,
  Verdict,
} from '../../../shared/protocol.ts'
import { ChapterTitle, Confetti, Fuse, Seconds, Stage, type Tone } from '../components/Bits.tsx'
import { Bot } from '../components/Bot.tsx'
import { Glyph, Icon, type IconName } from '../components/Glyphs.tsx'
import { mediaOf, Tile } from '../components/Tile.tsx'
import { Wiring } from '../components/Wiring.tsx'
import { stopClip } from '../lib/clips.ts'
import { estimateText, offText, position, startValue, tidy, valueAt } from '../lib/scale.ts'
import { playerSession } from '../lib/session.ts'
import { serverNow, socket, useGameEnd, useGameState, useOnConnect } from '../lib/socket.ts'
import { cx, fmt, KIND_HINT, KIND_LABEL, letter, navigate, useCountUp } from '../lib/util.ts'

/** The player's phone: follows the game phase by phase. */
export function Play() {
  const session = useMemo(() => playerSession.get(), [])
  const state = useGameState('player')
  const [gone, setGone] = useState<'kicked' | 'closed' | null>(null)

  useEffect(() => {
    if (!session) navigate('/', true)
  }, [session])

  // Claims the seat on arrival and again after every reconnect (phone locked, tunnel, server restart …).
  useOnConnect(() => {
    if (!session || gone) return
    socket.emit('player:resume', session, (reply) => {
      if (reply.ok) return
      playerSession.clear()
      navigate('/', true)
    })
  })

  useGameEnd((reason) => {
    playerSession.clear()
    setGone(reason)
  })

  const leave = () => {
    socket.emit('player:leave')
    playerSession.clear()
    navigate('/', true)
  }

  if (gone) {
    return (
      <Stage tone="steel" className="play">
        <main className="play__scene play__scene--center">
          <h1 className="play__headline">{gone === 'kicked' ? 'Du bist raus' : 'Quiz beendet'}</h1>
          <p className="play__text">
            {gone === 'kicked' ? 'Der Host hat dich aus der Lobby entfernt.' : 'Der Host hat die Lobby geschlossen.'}
          </p>
          <button className="btn btn--big" onClick={() => navigate('/', true)}>
            Zur Startseite
          </button>
        </main>
      </Stage>
    )
  }

  if (!session || !state) {
    return (
      <Stage tone="blue" className="play">
        <main className="play__scene play__scene--center">
          <Bot name={session?.name ?? ''} alive className="play__bot" />
          <p className="play__text">Einen Moment …</p>
        </main>
      </Stage>
    )
  }

  const { phase, question, me } = state
  const verdict = state.result?.verdict
  const tone: Tone =
    phase === 'reveal'
      ? verdict === 'correct'
        ? 'go'
        : verdict === 'partial'
          ? 'blue'
          : 'steel'
      : phase === 'intro' || phase === 'answering'
        ? 'ink'
        : 'blue'

  return (
    <Stage tone={tone} className="play">
      <header className="play__bar">
        <Bot name={me.name} className="play__avatar" />
        <b>{me.name}</b>
        {phase === 'lobby' ? (
          <button className="link" onClick={leave}>
            Verlassen
          </button>
        ) : (
          <span className="play__score">{fmt(me.score)}</span>
        )}
      </header>

      {phase === 'lobby' && (
        <main className="play__scene play__scene--center" key="lobby">
          <Bot name={me.name} alive className="play__bot" />
          <h1 className="play__headline">Du bist drin!</h1>
          <p className="play__text">
            Siehst du <b>{me.name}</b> vorn auf dem Whiteboard? Dann kann es gleich losgehen.
          </p>
          <p className="tag">
            {state.playerCount} {state.playerCount === 1 ? 'Bot' : 'Bots'} in der Lobby · {state.questionCount} Fragen
          </p>
        </main>
      )}

      {phase === 'chapter' && state.chapter && (
        <main className="play__scene play__scene--center play__chapter" key={`chapter-${state.chapter.index}`}>
          <p className="tag">
            Kapitel {state.chapter.index + 1} von {state.chapter.count}
          </p>
          <ChapterTitle title={state.chapter.title} />
          <p className="play__text">
            {state.chapter.size} {state.chapter.size === 1 ? 'Frage' : 'Fragen'}. Schau nach vorn, gleich geht's los!
          </p>
        </main>
      )}

      {phase === 'intro' && question && (
        <main className="play__scene play__scene--center" key={`intro-${question.index}`}>
          <p className="tag">
            {state.chapter ? `${state.chapter.title} · ` : ''}Frage {question.index + 1} von {question.total}
          </p>
          <span className="pill">{KIND_LABEL[question.kind]}</span>
          <h1 className="play__question">{question.title}</h1>
          <p className="play__text">{KIND_HINT[question.kind]}</p>
          <Fuse endsAt={state.endsAt} duration={state.duration} calm />
        </main>
      )}

      {phase === 'answering' && question && <Answering key={`q-${question.index}`} state={state} q={question} />}

      {phase === 'reveal' && question && state.result && (
        <Result key={`r-${question.index}`} state={state} q={question} verdict={state.result.verdict} />
      )}

      {phase === 'leaderboard' && (
        <main className="play__scene play__scene--center" key="rank">
          <p className="tag">Zwischenstand</p>
          <div className="rank">
            <span>Platz</span>
            <b>{me.rank}</b>
          </div>
          <p className="play__points">{fmt(me.score)} Punkte</p>
          <p className="play__text">
            {state.ahead ? (
              <>
                Noch <b>{fmt(state.ahead.gap)}</b> Punkte bis <b>{state.ahead.name}</b>.
              </>
            ) : (
              'Du führst. Jetzt bloß nicht nachlassen!'
            )}
          </p>
        </main>
      )}

      {phase === 'podium' && (
        <main className="play__scene play__scene--center" key="final">
          <Confetti fire={me.rank <= 3 ? 1 : 0} />
          <p className="tag">Endstand</p>
          <Bot name={me.name} alive className="play__bot" />
          <div className="rank" data-medal={me.rank <= 3 || undefined}>
            <span>Platz</span>
            <b>{me.rank}</b>
          </div>
          <p className="play__points">{fmt(me.score)} Punkte</p>
          <p className="play__text">
            {me.rank === 1 ? 'Du hast gewonnen. Stark!' : me.rank <= 3 ? 'Du stehst auf dem Treppchen!' : 'Danke fürs Mitspielen!'}
          </p>
        </main>
      )}
    </Stage>
  )
}

// ── Answering ────────────────────────────────────────────────────────────────

function Answering({ state, q }: { state: PlayerState; q: QuestionView }) {
  // Shown at once after a tap; the server's confirmation arrives a moment later in state.submitted.
  const [sent, setSent] = useState<Answer | null>(null)
  const draft = useRef<Answer | null>(null)
  const sentRef = useRef(false)
  const [timeUp, setTimeUp] = useState(false)
  const submitted = state.submitted ?? sent

  const submit = (answer: Answer) => {
    if (sentRef.current) return
    sentRef.current = true
    setSent(answer)
    stopClip()
    navigator.vibrate?.(30)
    socket.emit('player:answer', { index: q.index, answer }, (reply) => {
      if (reply.ok) return
      sentRef.current = false
      setSent(null)
    })
  }

  // When the clock runs out, whatever is selected but not yet sent goes out: the server waits a moment for it.
  const { endsAt } = state
  useEffect(() => {
    if (endsAt === null) return
    const id = setTimeout(() => {
      setTimeUp(true)
      if (draft.current) submit(draft.current)
    }, Math.max(0, endsAt - serverNow()))
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt])

  useEffect(() => stopClip, [])

  if (submitted) {
    return (
      <main className="play__scene play__scene--center">
        <div className="sent">
          <Icon name="check" />
        </div>
        <h1 className="play__headline">Eingeloggt!</h1>
        <Summary q={q} answer={submitted} />
        <p className="play__text">Mal sehen, was die anderen sagen …</p>
      </main>
    )
  }

  if (timeUp) {
    return (
      <main className="play__scene play__scene--center">
        <h1 className="play__headline">Zeit um!</h1>
      </main>
    )
  }

  const setDraft = (answer: Answer | null) => void (draft.current = answer)

  return (
    <main className="play__scene pad">
      <div className="pad__head">
        <Fuse endsAt={endsAt} duration={state.duration} />
        <div className="pad__meta">
          <span className="tag">
            {q.index + 1}/{q.total} · {KIND_LABEL[q.kind]}
          </span>
          <Seconds endsAt={endsAt} />
        </div>
        <h1 className="pad__title">{q.title}</h1>
        {q.image && <img className="pad__image" src={q.image} alt="" />}
      </div>
      {q.kind === 'estimate' ? (
        <EstimatePad q={q} onDraft={setDraft} onSubmit={submit} />
      ) : q.kind === 'match' ? (
        <MatchPad q={q} onDraft={setDraft} onSubmit={submit} />
      ) : q.kind === 'order' ? (
        <OrderPad q={q} onDraft={setDraft} onSubmit={submit} />
      ) : (
        <ChoicePad q={q} onDraft={setDraft} onSubmit={submit} />
      )}
    </main>
  )
}

type PadProps<Q> = { q: Q; onDraft: (answer: Answer | null) => void; onSubmit: (answer: Answer) => void }

function ChoicePad({ q, onDraft, onSubmit }: PadProps<ChoiceView>) {
  const [picks, setPicks] = useState<number[]>([])
  // One tap answers a plain single-choice question. With several answers – or sounds to
  // compare first – you select, then send.
  const confirm = q.kind === 'multiple' || q.options.some((o) => o.audio)
  // With several answers allowed, sending nothing at all says "none of these".
  const none = q.kind === 'multiple' && picks.length === 0

  const pick = (i: number) => {
    if (!confirm) return onSubmit({ kind: 'choice', picks: [i] })
    const next = q.kind === 'single' ? [i] : picks.includes(i) ? picks.filter((p) => p !== i) : [...picks, i]
    setPicks(next)
    onDraft(next.length ? { kind: 'choice', picks: next } : null)
  }

  return (
    <>
      <div className="pad__tiles" data-media={mediaOf(q.options[0] ?? {})}>
        {q.options.map((option, i) => (
          <Tile
            key={i}
            slot={i}
            content={option}
            mark={picks.includes(i) ? 'picked' : undefined}
            selectable={confirm}
            onPick={() => pick(i)}
            style={{ '--i': i } as CSSProperties}
          />
        ))}
      </div>
      {confirm && (
        <button
          className={cx('btn btn--big pad__send', !none && 'btn--go')}
          disabled={picks.length === 0 && !none}
          onClick={() => onSubmit({ kind: 'choice', picks })}
        >
          {none ? 'Keine davon abschicken' : picks.length > 1 ? `${picks.length} Antworten abschicken` : 'Abschicken'}
        </button>
      )}
    </>
  )
}

/** The slider runs over this many positions; on a log scale they are spread over the powers of ten. */
const SLIDER_STEPS = 1000

function EstimatePad({ q, onDraft, onSubmit }: PadProps<EstimateView>) {
  const [value, setValue] = useState(() => startValue(q))
  const [text, setText] = useState(() => String(startValue(q)))
  const [touched, setTouched] = useState(false)
  const clamp = (n: number) => Math.min(q.max, Math.max(q.min, n))
  const log = q.scale === 'log'

  const change = (next: number, keepText = false) => {
    const clean = Number(clamp(next).toFixed(6))
    setValue(clean)
    if (!keepText) setText(String(clean))
    setTouched(true)
    onDraft({ kind: 'estimate', value: clean })
  }

  // Linear: add or take away steps. Log: multiply, which is what moving along that scale means.
  const nudges = log
    ? [
        { label: '÷10', apply: (v: number) => tidy(q, v / 10) },
        { label: '÷2', apply: (v: number) => tidy(q, v / 2) },
        { label: '×2', apply: (v: number) => tidy(q, v * 2) },
        { label: '×10', apply: (v: number) => tidy(q, v * 10) },
      ]
    : [-10, -1, 1, 10].map((steps) => ({
        label: `${steps > 0 ? '+' : '−'}${fmt(Math.abs(steps) * q.step)}`,
        apply: (v: number) => v + steps * q.step,
      }))

  return (
    <div className="estimate">
      <label className="estimate__readout">
        {q.prefix && <span className="estimate__prefix">{q.prefix}</span>}
        {/* The hidden copy of the text gives the field its width, so prefix and unit sit right next to the number. */}
        <span className="estimate__number" data-text={text}>
          <input
            size={1}
            inputMode="decimal"
            aria-label="Deine Schätzung"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              const parsed = Number(e.target.value.replace(/\./g, '').replace(',', '.'))
              if (e.target.value.trim() !== '' && Number.isFinite(parsed)) change(parsed, true)
            }}
            onBlur={() => setText(String(value))}
          />
        </span>
        {q.unit && <span className="estimate__unit">{q.unit}</span>}
      </label>

      <input
        className="slider"
        type="range"
        aria-label="Schätzung einstellen"
        min={log ? 0 : q.min}
        max={log ? SLIDER_STEPS : q.max}
        step={log ? 1 : q.step}
        value={log ? Math.round(position(q, value) * SLIDER_STEPS) : value}
        style={{ '--fill': `${position(q, value) * 100}%` } as CSSProperties}
        onChange={(e) => change(log ? valueAt(q, Number(e.target.value) / SLIDER_STEPS) : Number(e.target.value))}
      />
      <div className="estimate__range">
        <span>{estimateText({ ...q, unit: undefined }, q.min)}</span>
        <span>{estimateText({ ...q, unit: undefined }, q.max)}</span>
      </div>

      <div className="estimate__nudge">
        {nudges.map((nudge) => (
          <button key={nudge.label} type="button" className="btn" onClick={() => change(nudge.apply(value))}>
            {nudge.label}
          </button>
        ))}
      </div>

      <button
        className="btn btn--go btn--big pad__send"
        disabled={!touched}
        onClick={() => onSubmit({ kind: 'estimate', value })}
      >
        {touched ? `${estimateText(q, value)} abschicken` : 'Erst schätzen …'}
      </button>
    </div>
  )
}

function MatchPad({ q, onDraft, onSubmit }: PadProps<MatchView>) {
  const [pairs, setPairs] = useState<number[]>(() => q.left.map(() => -1))
  const wired = pairs.filter((p) => p !== -1).length

  return (
    <>
      <p className="pad__hint">
        <Icon name="plug" />
        Links antippen, dann rechts das passende Gegenstück.
      </p>
      <Wiring
        left={q.left}
        right={q.right}
        pairs={pairs}
        onChange={(next) => {
          setPairs(next)
          onDraft(next.some((p) => p !== -1) ? { kind: 'match', pairs: next } : null)
        }}
      />
      <button
        className="btn btn--go btn--big pad__send"
        disabled={wired < pairs.length}
        onClick={() => onSubmit({ kind: 'match', pairs })}
      >
        {wired < pairs.length ? `${wired} von ${pairs.length} verkabelt` : 'Abschicken'}
      </button>
    </>
  )
}

function OrderPad({ q, onDraft, onSubmit }: PadProps<OrderView>) {
  // The items in the order they were tapped. Tapping one again takes it out, and the ones after it move up.
  const [tapped, setTapped] = useState<number[]>([])
  const n = q.items.length
  const answer = (list: number[]): Answer => ({ kind: 'order', order: q.items.map((_, place) => list[place] ?? -1) })

  const tap = (i: number) => {
    const next = tapped.includes(i) ? tapped.filter((t) => t !== i) : [...tapped, i]
    setTapped(next)
    onDraft(next.length ? answer(next) : null)
  }

  return (
    <>
      <p className="pad__hint">
        <Icon name="sort" />
        <span>
          Tippe der Reihe nach an: von <b>{q.ends[0]}</b> bis <b>{q.ends[1]}</b>.
        </span>
      </p>
      <div className="pad__tiles" data-media={mediaOf(q.items[0] ?? {})}>
        {q.items.map((item, i) => {
          const place = tapped.indexOf(i)
          return (
            <Tile
              key={i}
              slot={i}
              content={item}
              mark={place >= 0 ? 'picked' : undefined}
              place={place >= 0 ? place + 1 : undefined}
              selectable
              onPick={() => tap(i)}
              style={{ '--i': i } as CSSProperties}
            />
          )
        })}
      </div>
      <button className="btn btn--go btn--big pad__send" disabled={tapped.length < n} onClick={() => onSubmit(answer(tapped))}>
        {tapped.length < n ? `${tapped.length} von ${n} sortiert` : 'Abschicken'}
      </button>
    </>
  )
}

// ── After answering ──────────────────────────────────────────────────────────

/** A compact picture of an answer: the chosen options, the guessed number, or the number of cables. */
function Summary({ q, answer }: { q: QuestionView; answer: Answer }) {
  if (answer.kind === 'estimate') {
    return <p className="summary summary--number">{q.kind === 'estimate' ? estimateText(q, answer.value) : fmt(answer.value)}</p>
  }
  if (answer.kind === 'match') {
    const wired = answer.pairs.filter((p) => p !== -1).length
    return (
      <p className="summary">
        <Icon name="plug" /> {wired} von {answer.pairs.length} Kabeln gesteckt
      </p>
    )
  }
  if (answer.kind === 'order') {
    if (q.kind !== 'order') return null
    return (
      <ol className="summary summary--order">
        {answer.order.map((item, place) => (
          <li key={place}>
            <b>{place + 1}</b>
            {item === -1 ? '–' : itemName(q.items[item], item)}
          </li>
        ))}
      </ol>
    )
  }
  if (q.kind !== 'single' && q.kind !== 'multiple') return null
  if (answer.picks.length === 0) return <p className="summary">Keine der Antworten</p>
  return (
    <ul className="summary summary--chips">
      {answer.picks.map((i) => {
        const option = q.options[i]
        return (
          <li key={i} className="chip" data-slot={i % 6}>
            <Glyph slot={i} />
            {option?.text ?? (
              <>
                {option?.image && <img src={option.image} alt="" />}
                {mediaOf(option ?? {}) === 'audio' ? 'Signal' : 'Bild'} {letter(i)}
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** An item of an ordering question in a word: its text, or which picture it was. */
const itemName = (item: Content | undefined, i: number): string => item?.text ?? `Bild ${letter(i)}`

const HEADLINES: Record<Verdict, string[]> = {
  correct: ['Richtig!', 'Volltreffer!', 'Stark!', 'Sauber gelöst!'],
  partial: ['Fast!', 'Nicht schlecht!', 'Teilweise richtig'],
  wrong: ['Daneben', 'Leider nein', 'Knapp vorbei ist auch vorbei'],
  none: ['Zu langsam', 'Keine Antwort'],
}

const VERDICT_ICON: Record<Verdict, IconName> = { correct: 'check', partial: 'half', wrong: 'cross', none: 'clock' }

function Result({ state, q, verdict }: { state: PlayerState; q: QuestionView; verdict: Verdict }) {
  const { me, solution, submitted, note } = state
  const points = useCountUp(state.result?.points ?? 0, 0, 900, 350)
  // A trick question has no right option: everyone who answered fell for it.
  const tricked = solution?.kind === 'choice' && solution.picks.length === 0 && verdict === 'wrong'
  const headline = tricked ? 'Reingefallen!' : HEADLINES[verdict][q.index % HEADLINES[verdict].length]!

  useEffect(() => {
    navigator.vibrate?.(verdict === 'correct' ? [40, 60, 40] : 120)
  }, [verdict])

  let detail: string | null = null
  if (q.kind === 'estimate' && solution?.kind === 'estimate' && submitted?.kind === 'estimate') {
    detail = offText(q, submitted.value, solution.value)
  } else if (solution?.kind === 'match' && submitted?.kind === 'match') {
    const right = solution.pairs.filter((target, i) => submitted.pairs[i] === target).length
    detail = `${right} von ${solution.pairs.length} richtig verkabelt.`
  } else if (solution?.kind === 'order' && submitted?.kind === 'order') {
    const right = solution.order.filter((item, place) => submitted.order[place] === item).length
    detail = `${right} von ${solution.order.length} an der richtigen Stelle.`
  }

  return (
    <main className="play__scene play__scene--center result" data-verdict={verdict}>
      <div className="result__badge">
        <Icon name={VERDICT_ICON[verdict]} />
      </div>
      <h1 className="play__headline">{headline}</h1>
      {(state.result?.points ?? 0) > 0 && <p className="result__points">+{fmt(points)}</p>}
      {detail && <p className="play__text">{detail}</p>}
      {me.streak >= 2 && (
        <p className="result__streak">
          <Icon name="flame" /> {me.streak} in Folge richtig
        </p>
      )}

      {solution && (
        <div className="panel result__solution">
          <p className="tag">Richtig ist</p>
          {solution.kind === 'match' && q.kind === 'match' ? (
            <ul className="result__pairs">
              {solution.pairs.map((target, i) => (
                <li key={i} data-hit={(submitted?.kind === 'match' && submitted.pairs[i] === target) || undefined}>
                  <b>{q.left[i]?.text ?? letter(i)}</b>
                  <Icon name="next" />
                  <span>{q.right[target]?.text ?? `Feld ${target + 1}`}</span>
                </li>
              ))}
            </ul>
          ) : solution.kind === 'order' && q.kind === 'order' ? (
            <ol className="result__pairs result__order">
              {solution.order.map((item, place) => (
                <li key={place} data-hit={(submitted?.kind === 'order' && submitted.order[place] === item) || undefined}>
                  <b>{place + 1}</b>
                  <span>{itemName(q.items[item], item)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <Summary q={q} answer={solution} />
          )}
          {note && <p className="result__note">{note}</p>}
        </div>
      )}

      <p className="result__total">
        Platz {me.rank} · {fmt(me.score)} Punkte
      </p>
    </main>
  )
}
