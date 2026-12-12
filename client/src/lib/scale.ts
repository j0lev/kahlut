import type { EstimateView } from '../../../shared/protocol.ts'
import { fmt } from './util.ts'

const clamp = (q: EstimateView, value: number) => Math.min(q.max, Math.max(q.min, value))

/** Where a value sits on the question's scale, from 0 (min) to 1 (max). */
export function position(q: EstimateView, value: number): number {
  const v = clamp(q, value)
  if (q.scale === 'log') return Math.log(v / q.min) / Math.log(q.max / q.min)
  return (v - q.min) / (q.max - q.min)
}

/** Rounds to the question's steps, keeping two significant digits on a log scale (1.200, not 1.187). */
export function tidy(q: EstimateView, value: number): number {
  let v = value
  if (q.scale === 'log' && v > 0) {
    const unit = 10 ** (Math.floor(Math.log10(v)) - 1)
    v = Math.round(v / unit) * unit
  }
  v = q.min + Math.round((v - q.min) / q.step) * q.step
  return Number(clamp(q, v).toFixed(6))
}

/** The value at a position from 0 to 1. */
export function valueAt(q: EstimateView, share: number): number {
  const raw = q.scale === 'log' ? q.min * (q.max / q.min) ** share : q.min + share * (q.max - q.min)
  return tidy(q, raw)
}

/** Where the answer pad starts: the middle of a linear scale, the low end of a log scale. */
export function startValue(q: EstimateView): number {
  return q.scale === 'log' ? q.min : tidy(q, (q.min + q.max) / 2)
}

/** Labelled points along the scale: five even ones, or the powers of ten on a log scale. */
export function ticks(q: EstimateView): number[] {
  if (q.scale !== 'log') {
    return Array.from({ length: 5 }, (_, i) => (i === 0 ? q.min : i === 4 ? q.max : tidy(q, q.min + ((q.max - q.min) * i) / 4)))
  }
  const powers: number[] = []
  for (let e = Math.ceil(Math.log10(q.min)); e <= Math.floor(Math.log10(q.max)); e++) powers.push(10 ** e)
  const every = Math.ceil(powers.length / 8)
  return powers.filter((_, i) => i % every === 0)
}

/** A guess as people say it: prefix, number, unit. */
export const estimateText = (q: EstimateView, value: number): string =>
  `${q.prefix ?? ''}${fmt(value)}${q.unit ? ` ${q.unit}` : ''}`

/** How far off a guess is, as a short sentence for the player. */
export function offText(q: EstimateView, guess: number, answer: number): string {
  if (q.scale === 'log') {
    const factor = Math.max(guess, answer) / Math.min(guess, answer)
    if (factor < 1.05) return 'Auf den Punkt genau.'
    return `Du lagst um den Faktor ${fmt(factor < 10 ? Math.round(factor * 10) / 10 : Math.round(factor))} daneben.`
  }
  const off = Math.abs(guess - answer)
  return off === 0 ? 'Auf den Punkt genau.' : `Du lagst ${fmt(Number(off.toFixed(6)))}${q.unit ? ` ${q.unit}` : ''} daneben.`
}
