import qrcode from 'qrcode-generator'
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { useConnected, SERVER_URL } from '../lib/socket.ts'
import { cx, useRemaining } from '../lib/util.ts'
import { Cog } from './Glyphs.tsx'

// ── Brand ────────────────────────────────────────────────────────────────────

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cx('wordmark', className)} role="img" aria-label="kahluht">
      <span aria-hidden="true">kah</span>
      <span aria-hidden="true" className="wordmark__luh">
        luh
      </span>
      <span aria-hidden="true">t</span>
    </span>
  )
}

// ── Stage ────────────────────────────────────────────────────────────────────

export type Tone = 'blue' | 'ink' | 'go' | 'steel'

/** Full-screen backdrop: drifting blueprint grid in the given colour, with a pair of slow gears. */
export function Stage({ tone, className, children }: { tone: Tone; className?: string; children: ReactNode }) {
  useEffect(() => {
    // Keeps the browser chrome (and the overscroll area on phones) in the stage colour.
    const colors: Record<Tone, string> = { blue: '#0669cc', ink: '#1a1a1a', go: '#61ce70', steel: '#3a3a3a' }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors[tone])
    document.body.style.backgroundColor = colors[tone]
  }, [tone])

  return (
    <div className={cx('stage', className)} data-tone={tone}>
      <div className="stage__deco" aria-hidden="true">
        <Cog className="stage__cog stage__cog--a" teeth={14} />
        <Cog className="stage__cog stage__cog--b" teeth={10} />
      </div>
      {children}
    </div>
  )
}

/** Shown while the socket is down. On a free Render instance the first connection can take a minute. */
export function ConnectionBanner() {
  const connected = useConnected()
  if (connected) return null
  return (
    <div className="offline" role="status">
      <Cog className="offline__cog" teeth={8} />
      <div>
        <b>Verbinde mit dem Server …</b>
        <span>Wenn er geschlafen hat, braucht er bis zu einer Minute zum Aufwachen.</span>
        <code>{SERVER_URL}</code>
      </div>
    </div>
  )
}

// ── Countdown ────────────────────────────────────────────────────────────────

/** A burning fuse: the bar shrinks until the deadline. */
export function Fuse({ endsAt, duration, calm }: { endsAt: number | null; duration: number | null; calm?: boolean }) {
  const remaining = useRemaining(endsAt)
  const share = endsAt === null || !duration ? 0 : Math.min(1, remaining / duration)
  return (
    <div className="fuse" data-low={(!calm && endsAt !== null && remaining < 5000) || undefined}>
      <div className="fuse__fill" style={{ transform: `scaleX(${share})` }} />
    </div>
  )
}

export function Seconds({ endsAt }: { endsAt: number | null }) {
  const seconds = Math.ceil(useRemaining(endsAt) / 1000)
  return (
    <span className="seconds" data-low={seconds <= 5 || undefined} key={seconds}>
      {seconds}
    </span>
  )
}

// ── Chapter title ────────────────────────────────────────────────────────────

/** A chapter's title as keycaps, one per word, dropping in one after the other. */
export function ChapterTitle({ title, className }: { title: string; className?: string }) {
  const words = title.split(/\s+/).filter(Boolean)
  return (
    <h1 className={cx('keycaps', className)} aria-label={title}>
      {words.map((word, i) => (
        <span key={i} className="keycaps__key" style={{ '--i': i } as CSSProperties} aria-hidden="true">
          {word}
        </span>
      ))}
    </h1>
  )
}

// ── QR code ──────────────────────────────────────────────────────────────────

export function Qr({ value, className }: { value: string; className?: string }) {
  const { size, path } = useMemo(() => {
    const code = qrcode(0, 'M')
    code.addData(value)
    code.make()
    const n = code.getModuleCount()
    let d = ''
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        if (code.isDark(row, col)) d += `M${col} ${row}h1v1h-1z`
      }
    }
    return { size: n, path: d }
  }, [value])

  return (
    <svg className={className} viewBox={`-2 -2 ${size + 4} ${size + 4}`} shapeRendering="crispEdges" role="img" aria-label="QR-Code zum Beitreten">
      <rect x="-2" y="-2" width={size + 4} height={size + 4} fill="#fff" />
      <path d={path} fill="#1a1a1a" />
    </svg>
  )
}

// ── Confetti ─────────────────────────────────────────────────────────────────

const CONFETTI_COLORS = ['#ffffff', '#61ce70', '#9fd0ff', '#1a1a1a', '#0669cc', '#8a8a8a']

/** A burst of confetti in the house colours whenever `fire` changes to a new truthy value. */
export function Confetti({ fire }: { fire: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!fire || !canvas || !ctx) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const dpr = Math.min(2, devicePixelRatio || 1)
    const width = (canvas.width = canvas.clientWidth * dpr)
    const height = (canvas.height = canvas.clientHeight * dpr)
    const unit = Math.max(width, height) / 100

    const pieces = Array.from({ length: 220 }, (_, i) => {
      // Two cannons, bottom left and bottom right, firing towards the middle.
      const fromLeft = i % 2 === 0
      const angle = (fromLeft ? -Math.PI / 3 : (-2 * Math.PI) / 3) + (Math.random() - 0.5) * 0.9
      const speed = unit * (1.1 + Math.random() * 1.5)
      return {
        x: fromLeft ? 0 : width,
        y: height * 0.95,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w: unit * (0.5 + Math.random() * 0.7),
        h: unit * (0.9 + Math.random() * 0.9),
        spin: Math.random() * Math.PI,
        spinSpeed: (Math.random() - 0.5) * 0.4,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]!,
      }
    })

    let frame = 0
    let last = performance.now()
    const draw = (now: number) => {
      const dt = Math.min(2.5, (now - last) / 16.7)
      last = now
      ctx.clearRect(0, 0, width, height)
      let alive = false
      for (const p of pieces) {
        p.vy += unit * 0.028 * dt
        p.vx *= 0.992 ** dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.spin += p.spinSpeed * dt
        if (p.y < height + p.h) alive = true
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.spin)
        ctx.fillStyle = p.color
        // Squashing the width fakes a piece of paper tumbling in 3D.
        ctx.fillRect((-p.w / 2) * Math.cos(p.spin * 2), -p.h / 2, p.w * Math.cos(p.spin * 2), p.h)
        ctx.restore()
      }
      if (alive) frame = requestAnimationFrame(draw)
      else ctx.clearRect(0, 0, width, height)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [fire])

  return <canvas ref={ref} className="confetti" aria-hidden="true" />
}
