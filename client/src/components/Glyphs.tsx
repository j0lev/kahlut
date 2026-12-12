import type { ReactNode } from 'react'

// ── Answer shapes ────────────────────────────────────────────────────────────
// Every answer slot has a colour and a workshop part as its shape, so answers
// can be told apart without relying on colour alone.

function gearPath(teeth: number, outer: number, inner: number, hole: number): string {
  const step = (Math.PI * 2) / teeth
  const points: string[] = []
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2
    for (const [radius, offset] of [[inner, -0.3], [outer, -0.17], [outer, 0.17], [inner, 0.3]] as const) {
      const angle = a + offset * step
      points.push(`${(50 + radius * Math.cos(angle)).toFixed(1)} ${(50 + radius * Math.sin(angle)).toFixed(1)}`)
    }
  }
  return `M${points.join('L')}Z${ring(hole)}`
}

/** A circle as a sub-path, to punch a hole with fill-rule evenodd. */
const ring = (r: number) => `M${50 - r} 50a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`

const SHAPES = [
  // gear
  gearPath(8, 48, 36, 14),
  // lightning bolt
  'M60 3 16 56H44L36 97 84 42H56Z',
  // hex nut
  `M96 50 73 90H27L4 50 27 10H73Z${ring(17)}`,
  // cross-head
  'M37 6H63V37H94V63H63V94H37V63H6V37H37Z',
  // spark
  'M50 2 62 38 98 50 62 62 50 98 38 62 2 50 38 38Z',
  // magnet
  'M12 8H38V52A12 12 0 0 0 62 52V8H88V52A38 38 0 0 1 12 52Z',
]

export const SLOT_NAMES = ['Zahnrad', 'Blitz', 'Mutter', 'Kreuz', 'Funke', 'Magnet']

export function Glyph({ slot, className }: { slot: number; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <path d={SHAPES[slot % SHAPES.length]} fill="currentColor" fillRule="evenodd" strokeLinejoin="round" />
    </svg>
  )
}

/** The bare gear, for decoration. */
export function Cog({ className, teeth = 12 }: { className?: string; teeth?: number }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <path d={gearPath(teeth, 49, 41, 22)} fill="currentColor" fillRule="evenodd" />
    </svg>
  )
}

// ── Interface icons ──────────────────────────────────────────────────────────

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

const ICONS = {
  check: <path {...stroke} strokeWidth={4.5} d="M4.5 12.5 10 18 19.5 6.5" />,
  cross: <path {...stroke} strokeWidth={4.5} d="M6 6 18 18M18 6 6 18" />,
  half: <path {...stroke} strokeWidth={4.5} d="M5 12H19" />,
  play: <path fill="currentColor" d="M7 4.2v15.6a1 1 0 0 0 1.5.9l13-7.8a1 1 0 0 0 0-1.8l-13-7.8A1 1 0 0 0 7 4.2Z" />,
  stop: <rect fill="currentColor" x="5" y="5" width="14" height="14" rx="2.5" />,
  next: <path {...stroke} strokeWidth={3.5} d="M5 12h14M13 5.5 19.5 12 13 18.5" />,
  clock: (
    <>
      <circle {...stroke} cx="12" cy="13" r="8" />
      <path {...stroke} d="M12 8.5V13l3 2M9.5 2.5h5" />
    </>
  ),
  users: (
    <>
      <circle {...stroke} cx="9" cy="8" r="3.5" />
      <path {...stroke} d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.6A6.5 6.5 0 0 1 21.5 20" />
    </>
  ),
  expand: <path {...stroke} d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  sound: (
    <>
      <path fill="currentColor" d="M3 9.5v5a1 1 0 0 0 1 1h3l4.4 3.7a1 1 0 0 0 1.6-.8V5.6a1 1 0 0 0-1.6-.8L7 8.5H4a1 1 0 0 0-1 1Z" />
      <path {...stroke} strokeWidth={2.5} d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.3a8 8 0 0 1 0 11.4" />
    </>
  ),
  muted: (
    <>
      <path fill="currentColor" d="M3 9.5v5a1 1 0 0 0 1 1h3l4.4 3.7a1 1 0 0 0 1.6-.8V5.6a1 1 0 0 0-1.6-.8L7 8.5H4a1 1 0 0 0-1 1Z" />
      <path {...stroke} strokeWidth={2.5} d="M16.5 9.5 21.5 14.5M21.5 9.5 16.5 14.5" />
    </>
  ),
  screen: (
    <>
      <rect {...stroke} x="2.5" y="4" width="19" height="13" rx="2" />
      <path {...stroke} d="M8 21h8M12 17v4" />
    </>
  ),
  copy: (
    <>
      <rect {...stroke} x="8" y="8" width="12" height="12" rx="2.5" />
      <path {...stroke} d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </>
  ),
  flame: <path fill="currentColor" d="M12.5 2c.6 3.6-1 5.2-2.7 7C8 10.8 6.5 12.6 6.5 15.3a5.5 5.5 0 0 0 11 0c0-1.7-.6-3-1.4-4.2-.4 1.3-1.1 2-2.1 2.4.5-3.8-.2-8.3-1.5-11.5Z" />,
  plug: <path {...stroke} d="M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0ZM12 17v4" />,
  list: <path {...stroke} d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5" />,
  sort: <path {...stroke} d="M6 4v16M2.5 16.5 6 20l3.5-3.5M13 6h8M13 12h6M13 18h4" />,
  target: (
    <>
      <circle {...stroke} cx="12" cy="12" r="8.5" />
      <circle {...stroke} cx="12" cy="12" r="3.5" />
    </>
  ),
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof ICONS

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg className={className ?? 'icon'} viewBox="0 0 24 24" aria-hidden="true">
      {ICONS[name]}
    </svg>
  )
}
