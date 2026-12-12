import type { CSSProperties, KeyboardEvent } from 'react'
import type { Content } from '../../../shared/protocol.ts'
import { toggleClip, usePlayingClip } from '../lib/clips.ts'
import { cx, letter } from '../lib/util.ts'
import { Glyph, Icon, SLOT_NAMES } from './Glyphs.tsx'

export type TileMark = 'picked' | 'right' | 'wrong' | 'faded'

/** Play button for an audio clip, with a little equaliser while it runs. */
export function Clip({ src, label }: { src: string; label: string }) {
  const playing = usePlayingClip() === src
  return (
    // Only the round button plays. The rest stays part of whatever surrounds the clip,
    // so on an answer tile a tap next to the button still selects the answer.
    <span className="clip" data-playing={playing || undefined}>
      <button
        type="button"
        className="clip__button"
        aria-label={playing ? `${label} stoppen` : `${label} abspielen`}
        onClick={(e) => {
          e.stopPropagation()
          toggleClip(src)
        }}
      >
        <Icon name={playing ? 'stop' : 'play'} />
      </button>
      <span className="clip__bars" aria-hidden="true">
        {Array.from({ length: 7 }, (_, i) => (
          <i key={i} style={{ animationDelay: `${-i * 0.13}s` }} />
        ))}
      </span>
    </span>
  )
}

/** What a tile or a matching item shows: text, a picture, a sound – or a mix. */
export function ContentView({ content, label }: { content: Content; label: string }) {
  return (
    <>
      {content.image && (
        <span className="media-image">
          <img src={content.image} alt={content.text ?? label} draggable={false} />
        </span>
      )}
      {content.audio && <Clip src={content.audio} label={label} />}
      {content.text && <span className="media-text">{content.text}</span>}
    </>
  )
}

export const mediaOf = (content: Content): 'image' | 'audio' | 'text' =>
  content.image ? 'image' : content.audio ? 'audio' : 'text'

type TileProps = {
  slot: number
  content: Content
  mark?: TileMark
  onPick?: () => void
  /** Shows an empty check ring while not picked: the sign that this tile is selected first and sent later. */
  selectable?: boolean
  /** A place in an order, shown in the badge instead of the check. */
  place?: number
  style?: CSSProperties
}

/** One answer option: a big key in the slot's colour, carrying the slot's shape. */
export function Tile({ slot, content, mark, onPick, selectable, place, style }: TileProps) {
  const media = mediaOf(content)
  const name = content.text ?? `${media === 'image' ? 'Bild' : 'Signal'} ${letter(slot)}`
  const live = onPick !== undefined
  const onKey = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
    e.preventDefault()
    onPick?.()
  }

  return (
    // A div, not a button: audio tiles contain their own play button.
    <div
      className={cx('tile', live && 'tile--live')}
      data-slot={slot % 6}
      data-media={media}
      data-mark={mark}
      style={style}
      role={live ? 'button' : undefined}
      tabIndex={live ? 0 : undefined}
      aria-pressed={live ? mark === 'picked' : undefined}
      aria-label={live ? `${SLOT_NAMES[slot % 6]}: ${name}` : undefined}
      onClick={onPick}
      onKeyDown={live ? onKey : undefined}
    >
      <span className="tile__tag">
        <Glyph slot={slot} className="tile__glyph" />
        {media !== 'text' && <span className="tile__letter">{letter(slot)}</span>}
      </span>
      <span className="tile__body">
        <ContentView content={content} label={name} />
      </span>
      {place !== undefined ? (
        <span className="tile__check tile__check--place" key={`place-${place}`}>
          {place}
        </span>
      ) : mark === 'picked' || mark === 'right' ? (
        <span className="tile__check" key="on">
          <Icon name="check" />
        </span>
      ) : (
        selectable && <span className="tile__check tile__check--empty" key="off" />
      )}
    </div>
  )
}
