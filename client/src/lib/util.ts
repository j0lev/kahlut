import { useEffect, useReducer, useState, useSyncExternalStore } from 'react'
import type { QuestionView } from '../../../shared/protocol.ts'
import { serverNow } from './socket.ts'

// ── routing ──────────────────────────────────────────────────────────────────

export function navigate(path: string, replace = false): void {
  if (replace) history.replaceState(null, '', path)
  else history.pushState(null, '', path)
  dispatchEvent(new PopStateEvent('popstate'))
}

const onPath = (notify: () => void) => {
  addEventListener('popstate', notify)
  return () => removeEventListener('popstate', notify)
}

export function usePath(): string {
  return useSyncExternalStore(onPath, () => location.pathname)
}

// ── time ─────────────────────────────────────────────────────────────────────

/** Milliseconds until `endsAt` on the server's clock, refreshed ten times a second. */
export function useRemaining(endsAt: number | null): number {
  const [, tick] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (endsAt === null) return
    const id = setInterval(tick, 100)
    return () => clearInterval(id)
  }, [endsAt])
  return endsAt === null ? 0 : Math.max(0, endsAt - serverNow())
}

/** Animates a number from `from` to `target`. */
export function useCountUp(target: number, from = 0, ms = 1100, delay = 0): number {
  const [value, setValue] = useState(from)
  useEffect(() => {
    let frame = 0
    const t0 = performance.now() + delay
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms))
      setValue(Math.round(from + (target - from) * (1 - (1 - k) ** 3)))
      if (k < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, from, ms, delay])
  return value
}

// ── text ─────────────────────────────────────────────────────────────────────

const numberFormat = (() => {
  try {
    // 'min2' keeps years readable (2012, not 2.012) while still grouping 384.400.
    return new Intl.NumberFormat('de-DE', { useGrouping: 'min2', maximumFractionDigits: 2 } as Intl.NumberFormatOptions)
  } catch {
    return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })
  }
})()

export const fmt = (n: number): string => numberFormat.format(n)

const compactFormat = new Intl.NumberFormat('de-DE', { notation: 'compact', maximumFractionDigits: 1 })

/** Short form for scale labels: millions and up as '1 Mio.', smaller numbers in full. */
export const fmtShort = (n: number): string => (Math.abs(n) >= 1_000_000 ? compactFormat.format(n) : fmt(n))

export const letter = (index: number): string => String.fromCharCode(65 + index)

/** Stable 32-bit hash (FNV-1a): the same name gives the same robot on every screen. */
export function hash(text: string): number {
  let h = 2166136261
  for (const ch of text) {
    h ^= ch.codePointAt(0)!
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export const cx = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(' ')

export const KIND_LABEL: Record<QuestionView['kind'], string> = {
  single: 'Eine Antwort',
  multiple: 'Mehrere Antworten',
  estimate: 'Schätzfrage',
  match: 'Verkabeln',
  order: 'Reihenfolge',
}

export const KIND_HINT: Record<QuestionView['kind'], string> = {
  single: 'Genau eine Antwort stimmt.',
  multiple: 'Es können mehrere Antworten stimmen – oder keine.',
  estimate: 'Je näher dran, desto mehr Punkte.',
  match: 'Verbinde, was zusammengehört.',
  order: 'Bring alles in die richtige Reihenfolge.',
}
