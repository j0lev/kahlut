import { useEffect, useState, type FormEvent } from 'react'
import { Stage, Wordmark } from '../components/Bits.tsx'
import { Bot } from '../components/Bot.tsx'
import { Icon } from '../components/Glyphs.tsx'
import { playerSession } from '../lib/session.ts'
import { socket, useOnConnect } from '../lib/socket.ts'
import { navigate } from '../lib/util.ts'

const NAME_KEY = 'kahluht.name'
const NO_ANSWER = 'Der Server antwortet gerade nicht. Versuch es gleich nochmal.'

function recall(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? ''
  } catch {
    return ''
  }
}

/** Where players land: enter the PIN (or arrive with it from the QR code), pick a name, join. */
export function Home({ pinFromLink }: { pinFromLink?: string }) {
  const [step, setStep] = useState<'pin' | 'name'>('pin')
  const [pin, setPin] = useState(pinFromLink ?? '')
  const [name, setName] = useState(recall)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    // A reload in the middle of a game goes straight back into it.
    if (playerSession.get()) navigate('/play', true)
  }, [])

  const checkPin = (value: string) => {
    setBusy(true)
    socket.timeout(10_000).emit('pin:check', { pin: value }, (err, reply) => {
      setBusy(false)
      if (err) return setError(NO_ANSWER)
      if (!reply.ok) return setError(reply.error)
      setError('')
      setStep('name')
    })
  }

  // Arriving through the QR code: the PIN is already known, check it as soon as the server is reachable.
  useOnConnect(() => {
    if (pinFromLink && step === 'pin') checkPin(pinFromLink)
  })

  const submitPin = (e: FormEvent) => {
    e.preventDefault()
    if (pin.length === 6 && !busy) checkPin(pin)
  }

  const submitName = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    socket.timeout(10_000).emit('player:join', { pin, name }, (err, reply) => {
      setBusy(false)
      if (err) return setError(NO_ANSWER)
      if (!reply.ok) return setError(reply.error)
      try {
        localStorage.setItem(NAME_KEY, name.trim())
      } catch {
        // the name is simply not remembered
      }
      playerSession.set({ pin, name: name.trim(), playerId: reply.playerId, playerKey: reply.playerKey })
      navigate('/play')
    })
  }

  return (
    <Stage tone="blue" className="home">
      <main className="home__main">
        <Wordmark className="home__logo" />
        <p className="home__claim">Das Live-Quiz mit Köpfchen und Tempo</p>

        {step === 'pin' ? (
          <form className="panel home__form" onSubmit={submitPin} key="pin">
            <label className="tag" htmlFor="pin">
              Spiel-PIN
            </label>
            <input
              id="pin"
              className="field field--pin"
              inputMode="numeric"
              autoComplete="off"
              placeholder="000000"
              maxLength={6}
              value={pin}
              autoFocus
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                setError('')
              }}
            />
            <button className="btn btn--go btn--big" disabled={pin.length !== 6 || busy}>
              {busy ? 'Suche Lobby …' : 'Weiter'}
              <Icon name="next" />
            </button>
          </form>
        ) : (
          <form className="panel home__form" onSubmit={submitName} key="name">
            <Bot name={name} alive className="home__bot" />
            <label className="tag" htmlFor="name">
              Wie heißt dein Bot?
            </label>
            <input
              id="name"
              className="field"
              autoComplete="nickname"
              autoCapitalize="words"
              enterKeyHint="go"
              placeholder="Dein Name"
              maxLength={16}
              value={name}
              autoFocus
              onChange={(e) => {
                setName(e.target.value)
                setError('')
              }}
            />
            <button className="btn btn--go btn--big" disabled={!name.trim() || busy}>
              Rein in die Lobby
              <Icon name="next" />
            </button>
            <button
              type="button"
              className="link"
              onClick={() => {
                setStep('pin')
                setError('')
                navigate('/', true)
              }}
            >
              Andere PIN eingeben
            </button>
          </form>
        )}

        <p className="home__error" role="alert">
          {error}
        </p>
      </main>

      <a
        className="home__host"
        href="/host"
        onClick={(e) => {
          e.preventDefault()
          navigate('/host')
        }}
      >
        <Icon name="screen" />
        Quiz leiten
      </a>
    </Stage>
  )
}
