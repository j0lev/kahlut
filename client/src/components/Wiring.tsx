import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type { Content } from '../../../shared/protocol.ts'
import { cx, letter } from '../lib/util.ts'
import { Icon } from './Glyphs.tsx'
import { ContentView, mediaOf } from './Tile.tsx'

type Point = { x: number; y: number }

type WiringProps = {
  left: Content[]
  right: Content[]
  /** pairs[leftIndex] = position in the right column, -1 = open. */
  pairs: number[]
  /** Makes the board interactive. */
  onChange?: (pairs: number[]) => void
  /** Per left item: how many players got it right, out of how many (shown on the big screen at the reveal). */
  hits?: { counts: number[]; of: number }
}

/** Centre of `el` relative to `root`, from layout offsets – unlike getBoundingClientRect this ignores running transforms. */
function centreWithin(el: HTMLElement | null, root: HTMLElement): Point {
  if (!el) return { x: 0, y: 0 }
  let x = el.offsetWidth / 2
  let y = el.offsetHeight / 2
  for (let node: HTMLElement | null = el; node && node !== root; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft
    y += node.offsetTop
  }
  return { x, y }
}

/**
 * The matching question as a patch panel: items on the left, their counterparts on the right,
 * and a cable for every connection.
 */
export function Wiring({ left, right, pairs, onChange, hits }: WiringProps) {
  const live = onChange !== undefined
  const board = useRef<HTMLDivElement>(null)
  const leftSockets = useRef<(HTMLElement | null)[]>([])
  const rightSockets = useRef<(HTMLElement | null)[]>([])
  const [anchors, setAnchors] = useState<{ left: Point[]; right: Point[] } | null>(null)
  /** The left item the next tap on the right will be wired to. */
  const [active, setActive] = useState<number | null>(live ? 0 : null)

  const measure = useCallback(() => {
    const root = board.current
    if (!root) return
    setAnchors({
      left: left.map((_, i) => centreWithin(leftSockets.current[i] ?? null, root)),
      right: right.map((_, i) => centreWithin(rightSockets.current[i] ?? null, root)),
    })
  }, [left, right])

  useLayoutEffect(() => {
    measure()
    const observer = new ResizeObserver(measure)
    if (board.current) observer.observe(board.current)
    return () => observer.disconnect()
  }, [measure])

  useEffect(() => {
    // Web fonts arriving late change the row heights.
    void document.fonts?.ready.then(measure)
  }, [measure])

  const tapLeft = (i: number) => {
    if (!onChange) return
    if (pairs[i] !== -1) onChange(pairs.map((p, index) => (index === i ? -1 : p)))
    setActive(i)
  }

  const tapRight = (j: number) => {
    if (!onChange) return
    const owner = pairs.indexOf(j)
    if (active === null) {
      // Nothing selected: tapping a wired item pulls its cable and lets you re-plug it.
      if (owner === -1) return
      onChange(pairs.map((p) => (p === j ? -1 : p)))
      setActive(owner)
      return
    }
    const next = pairs.map((p) => (p === j ? -1 : p))
    next[active] = j
    onChange(next)
    // Move on to the next open item, so wiring top to bottom needs taps on the right only.
    const order = [...next.keys()]
    const open = [...order.slice(active + 1), ...order.slice(0, active)].find((i) => next[i] === -1)
    setActive(open ?? null)
  }

  const keyTap = (tap: () => void) => (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    tap()
  }

  return (
    <div className="wiring" ref={board} data-live={live || undefined} data-media={mediaOf(left[0] ?? {})}>
      <svg className="wiring__cables" aria-hidden="true">
        {anchors &&
          pairs.map((target, i) => {
            const from = anchors.left[i]
            const to = anchors.right[target]
            if (target === -1 || !from || !to) return null
            const bend = (to.x - from.x) * 0.5
            const d = `M${from.x} ${from.y}C${from.x + bend} ${from.y} ${to.x - bend} ${to.y} ${to.x} ${to.y}`
            return (
              <g key={`${i}-${target}`} className="cable" data-slot={i % 6} style={{ '--i': i } as CSSProperties}>
                <path className="cable__rim" d={d} pathLength={1} />
                <path className="cable__core" d={d} pathLength={1} />
              </g>
            )
          })}
      </svg>

      <ul className="wiring__col wiring__col--left">
        {left.map((content, i) => (
          <li key={i} style={{ '--i': i } as CSSProperties}>
            <div
              className={cx('plug', 'plug--left')}
              data-slot={i % 6}
              data-active={active === i || undefined}
              data-wired={pairs[i] !== -1 || undefined}
              role={live ? 'button' : undefined}
              tabIndex={live ? 0 : undefined}
              onClick={live ? () => tapLeft(i) : undefined}
              onKeyDown={live ? keyTap(() => tapLeft(i)) : undefined}
            >
              <span className="plug__letter">{letter(i)}</span>
              <span className="plug__body">
                <ContentView content={content} label={`Feld ${letter(i)}`} />
              </span>
              {hits && (
                <span className="plug__hits">
                  <Icon name="check" />
                  {hits.counts[i] ?? 0}/{hits.of}
                </span>
              )}
              <span className="plug__socket" ref={(el) => void (leftSockets.current[i] = el)} />
            </div>
          </li>
        ))}
      </ul>

      <ul className="wiring__col wiring__col--right">
        {right.map((content, j) => {
          const owner = pairs.indexOf(j)
          return (
            <li key={j} style={{ '--i': j } as CSSProperties}>
              <div
                className={cx('plug', 'plug--right')}
                data-slot={owner === -1 ? undefined : owner % 6}
                data-wired={owner !== -1 || undefined}
                role={live ? 'button' : undefined}
                tabIndex={live ? 0 : undefined}
                onClick={live ? () => tapRight(j) : undefined}
                onKeyDown={live ? keyTap(() => tapRight(j)) : undefined}
              >
                <span className="plug__socket" ref={(el) => void (rightSockets.current[j] = el)} />
                <span className="plug__body">
                  <ContentView content={content} label={`Ziel ${j + 1}`} />
                </span>
                {owner !== -1 && <span className="plug__letter">{letter(owner)}</span>}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
