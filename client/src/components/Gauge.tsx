import type { CSSProperties } from 'react'
import type { EstimateView, Stats } from '../../../shared/protocol.ts'
import { estimateText, position, ticks as ticksOf } from '../lib/scale.ts'
import { fmtShort } from '../lib/util.ts'
import { Bot } from './Bot.tsx'

type GaugeProps = {
  q: EstimateView
  /** Given at the reveal: everybody's guesses and the right answer. */
  stats?: Extract<Stats, { kind: 'estimate' }> | null
  answer?: number | null
}

/** Width of one guess marker in percent of the scale; guesses closer than this stack up. */
const BUCKET = 2.3
const MAX_STACK = 7

/** The estimate question on the big screen: a scale from min to max that fills with guesses at the reveal. */
export function Gauge({ q, stats, answer }: GaugeProps) {
  const at = (value: number) => position(q, value) * 100
  const unit = q.unit ? ` ${q.unit}` : ''
  const prefix = q.prefix ?? ''
  const revealed = stats != null && answer != null
  const ticks = ticksOf(q)

  const stacks = new Map<number, number>()
  const dots = (stats?.guesses ?? []).map((value) => {
    const bucket = Math.round(at(value) / BUCKET)
    const level = stacks.get(bucket) ?? 0
    stacks.set(bucket, level + 1)
    return { left: bucket * BUCKET, level: Math.min(level, MAX_STACK) }
  })

  return (
    <div className="gauge" data-revealed={revealed || undefined}>
      <div className="gauge__field">
        {!revealed && <span className="gauge__probe">?</span>}
        {dots.map((dot, i) => (
          <i
            key={i}
            className="gauge__dot"
            style={{ left: `${dot.left}%`, '--level': dot.level, '--i': i } as CSSProperties}
          />
        ))}
        {revealed && (
          <div className="gauge__flag" style={{ left: `${at(answer)}%` }}>
            <b>{estimateText(q, answer)}</b>
          </div>
        )}
      </div>

      <div className="gauge__axis">
        {ticks.map((value, i) => (
          <span key={i} className="gauge__tick" style={{ left: `${at(value)}%` }}>
            {prefix}
            {fmtShort(value)}
            {i === ticks.length - 1 ? unit : ''}
          </span>
        ))}
      </div>

      {revealed && stats.closest.length > 0 && (
        <ol className="gauge__closest">
          <li className="tag">Am nächsten dran</li>
          {stats.closest.map((guess, i) => (
            <li key={guess.name} className="gauge__winner" style={{ '--i': i } as CSSProperties}>
              <Bot name={guess.name} />
              <span>{guess.name}</span>
              <b>{estimateText(q, guess.value)}</b>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
