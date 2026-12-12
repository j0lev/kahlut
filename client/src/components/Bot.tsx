import type { CSSProperties, ReactNode } from 'react'
import { cx, hash } from '../lib/util.ts'

// Every player gets a robot built from their name: same name, same robot, on every screen.

const INK = '#1a1a1a'
const line = { fill: 'none', stroke: INK, strokeWidth: 4.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const part = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: 'round' } as const

const SHELLS = [
  { fill: '#0669cc', glow: '#9fd0ff' },
  { fill: '#61ce70', glow: '#ffffff' },
  { fill: '#ffffff', glow: '#61ce70' },
  { fill: '#9fd0ff', glow: '#ffffff' },
  { fill: '#8a8a8a', glow: '#61ce70' },
]

const ANTENNAS: ((glow: string) => ReactNode)[] = [
  (glow) => (
    <>
      <path {...line} d="M50 24V11" />
      <circle {...part} cx="50" cy="9" r="5.5" fill={glow} />
    </>
  ),
  (glow) => (
    <>
      <path {...line} d="M37 24 31 11M63 24 69 11" />
      <circle {...part} cx="30" cy="9" r="4.5" fill={glow} />
      <circle {...part} cx="70" cy="9" r="4.5" fill={glow} />
    </>
  ),
  () => <path {...line} d="M50 24 43 17 57 12 50 4" />,
  (glow) => (
    <>
      <path {...line} d="M50 24V19" />
      <circle {...part} cx="50" cy="12" r="7" fill={glow} />
    </>
  ),
  (glow) => <rect {...part} x="36" y="13" width="28" height="11" rx="4" fill={glow} />,
]

const EARS: ((fill: string) => ReactNode)[] = [
  () => null,
  (fill) => (
    <>
      <rect {...part} x="6" y="42" width="11" height="20" rx="3" fill={fill} />
      <rect {...part} x="83" y="42" width="11" height="20" rx="3" fill={fill} />
    </>
  ),
  (fill) => (
    <>
      <circle {...part} cx="13" cy="52" r="7" fill={fill} />
      <circle {...part} cx="87" cy="52" r="7" fill={fill} />
    </>
  ),
]

const HEAD_RADII = [9, 18, 28]

const EYES: ((glow: string) => ReactNode)[] = [
  () => (
    <>
      <circle {...part} cx="36" cy="47" r="9" fill="#fff" />
      <circle {...part} cx="64" cy="47" r="9" fill="#fff" />
      <circle cx="37" cy="48" r="4" fill={INK} />
      <circle cx="65" cy="48" r="4" fill={INK} />
    </>
  ),
  () => (
    <>
      <rect {...part} x="27" y="39" width="17" height="17" rx="3.5" fill="#fff" />
      <rect {...part} x="56" y="39" width="17" height="17" rx="3.5" fill="#fff" />
      <rect x="33" y="45" width="6.5" height="6.5" rx="1" fill={INK} />
      <rect x="62" y="45" width="6.5" height="6.5" rx="1" fill={INK} />
    </>
  ),
  (glow) => (
    <>
      <rect x="25" y="38" width="50" height="18" rx="9" fill={INK} />
      <circle cx="38" cy="47" r="4" fill={glow} />
      <circle cx="62" cy="47" r="4" fill={glow} />
    </>
  ),
  () => (
    <>
      <circle {...part} cx="50" cy="47" r="13" fill="#fff" />
      <circle cx="51" cy="48" r="6" fill={INK} />
    </>
  ),
  () => <path {...line} strokeWidth={5.5} d="M27 50q9-11 18 0M55 50q9-11 18 0" />,
  () => (
    <>
      <circle {...part} cx="36" cy="46" r="11" fill="#fff" />
      <circle {...part} cx="66" cy="48" r="6.5" fill="#fff" />
      <circle cx="37" cy="47" r="4.5" fill={INK} />
      <circle cx="66" cy="48" r="2.5" fill={INK} />
    </>
  ),
]

const MOUTHS: ReactNode[] = [
  <path {...line} d="M38 68H62" />,
  <path {...line} d="M36 65q14 11 28 0" />,
  <>
    <rect {...part} strokeWidth={4} x="33" y="62" width="34" height="11" rx="3" fill="#fff" />
    <path {...line} strokeWidth={3.5} d="M41.5 62V73M50 62V73M58.5 62V73" />
  </>,
  <circle {...part} cx="50" cy="68" r="4.5" fill={INK} />,
  <path {...line} d="M33 69 40 64 47 69 54 64 61 69 67 64" />,
  <path {...part} d="M36 63H64A14 12 0 0 1 36 63Z" fill={INK} />,
]

export function Bot({ name, className, alive = false }: { name: string; className?: string; alive?: boolean }) {
  const h = hash(name.trim().toLocaleLowerCase('de') || '?')
  const pick = <T,>(options: T[], shift: number): T => options[(h >>> shift) % options.length]!
  const shell = pick(SHELLS, 0)
  const blinkDelay = { '--blink-delay': `${-((h >>> 20) % 40) / 10}s` } as CSSProperties

  return (
    <svg className={cx('bot', alive && 'bot--alive', className)} viewBox="0 0 100 100" aria-hidden="true" style={blinkDelay}>
      {pick(ANTENNAS, 3)(shell.glow)}
      {pick(EARS, 6)(shell.fill)}
      <rect {...part} x="17" y="24" width="66" height="58" rx={pick(HEAD_RADII, 9)} fill={shell.fill} />
      <g className="bot__eyes">{pick(EYES, 12)(shell.glow)}</g>
      {pick(MOUTHS, 16)}
    </svg>
  )
}
