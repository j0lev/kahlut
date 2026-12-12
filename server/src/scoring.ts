import type { Answer, Verdict } from '../../shared/protocol.ts'
import type { EstimateQuestion, Question } from './quiz.ts'

export const MAX_POINTS = 1000

/**
 * How a game shuffles a question: layout[position] = index of the item shown there.
 * For matching the right column is shuffled, for ordering the items themselves.
 */
export type Layout = number[]

export function solve(q: Question, layout: Layout | null): Answer {
  if (q.kind === 'estimate') return { kind: 'estimate', value: q.answer }
  if (q.kind === 'match') return { kind: 'match', pairs: q.pairs.map((_, i) => layout!.indexOf(i)) }
  // The items are listed in the right order, so place p belongs to the item listed p-th.
  if (q.kind === 'order') return { kind: 'order', order: q.items.map((_, place) => layout!.indexOf(place)) }
  return { kind: 'choice', picks: q.options.flatMap((o, i) => (o.correct ? [i] : [])) }
}

/** Turns untrusted client input into a well-formed answer for this question, or null. */
export function sanitize(q: Question, raw: unknown): Answer | null {
  if (!raw || typeof raw !== 'object') return null
  const a = raw as Record<string, unknown>

  if (q.kind === 'estimate') {
    if (a.kind !== 'estimate' || typeof a.value !== 'number' || !Number.isFinite(a.value)) return null
    return { kind: 'estimate', value: Math.min(q.max, Math.max(q.min, a.value)) }
  }

  if (q.kind === 'match') {
    if (a.kind !== 'match') return null
    const pairs = assignment(a.pairs, q.pairs.length)
    return pairs ? { kind: 'match', pairs } : null
  }

  if (q.kind === 'order') {
    if (a.kind !== 'order') return null
    const order = assignment(a.order, q.items.length)
    return order ? { kind: 'order', order } : null
  }

  if (a.kind !== 'choice' || !Array.isArray(a.picks)) return null
  const picks = [...new Set(a.picks as unknown[])].filter(
    (n): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < q.options.length,
  )
  if (picks.length !== a.picks.length) return null
  // Multiple choice may be sent with nothing picked: that answers "none of these".
  if (q.kind === 'single' && picks.length !== 1) return null
  return { kind: 'choice', picks: picks.sort((x, y) => x - y) }
}

/** n slots, each holding a different index below n or -1 for empty; at least one filled. Null if not. */
function assignment(raw: unknown, n: number): number[] | null {
  if (!Array.isArray(raw) || raw.length !== n) return null
  const used = new Set<number>()
  for (const v of raw) {
    if (v === -1) continue
    if (!Number.isInteger(v) || v < 0 || v >= n || used.has(v)) return null
    used.add(v)
  }
  return used.size > 0 ? [...(raw as number[])] : null
}

/** How far a guess is from a value, in the question's own measure: plain difference, or powers of ten on a log scale. */
export function distance(q: EstimateQuestion, guess: number, value: number): number {
  return q.scale === 'log' ? Math.abs(Math.log10(guess / value)) : Math.abs(guess - value)
}

/** How right an answer is, from 0 to 1. */
export function grade(q: Question, layout: Layout | null, answer: Answer): number {
  const solution = solve(q, layout)

  if (solution.kind === 'estimate' && answer.kind === 'estimate' && q.kind === 'estimate') {
    return Math.max(0, 1 - distance(q, answer.value, solution.value) / q.tolerance)
  }
  if (solution.kind === 'match' && answer.kind === 'match') {
    const hits = solution.pairs.filter((right, left) => answer.pairs[left] === right).length
    return hits / solution.pairs.length
  }
  if (solution.kind === 'order' && answer.kind === 'order') {
    const hits = solution.order.filter((item, place) => answer.order[place] === item).length
    return hits / solution.order.length
  }
  if (solution.kind === 'choice' && answer.kind === 'choice') {
    // On a trick question with no right option, the only right answer is to pick nothing.
    if (solution.picks.length === 0) return answer.picks.length === 0 ? 1 : 0
    const hits = answer.picks.filter((p) => solution.picks.includes(p)).length
    const misses = answer.picks.length - hits
    // A wrong pick cancels a right one, so ticking everything is worth nothing.
    return Math.max(0, hits - misses) / solution.picks.length
  }
  return 0
}

export function verdictOf(fraction: number): Verdict {
  return fraction >= 1 ? 'correct' : fraction > 0 ? 'partial' : 'wrong'
}

/** Full points for an instant answer, falling to half by the end of the time limit. */
export function pointsFor(fraction: number, elapsedShare: number): number {
  const speed = 1 - Math.min(1, Math.max(0, elapsedShare)) / 2
  return Math.round(MAX_POINTS * fraction * speed)
}
