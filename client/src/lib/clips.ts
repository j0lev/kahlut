// Playback of the audio clips used as answer options. One clip at a time, app-wide.

import { useSyncExternalStore } from 'react'

let audio: HTMLAudioElement | null = null
let playing: string | null = null
/** Bumped by every direct play/stop, which makes a running sequence give up. */
let generation = 0
const listeners = new Set<() => void>()

function setPlaying(src: string | null, element: HTMLAudioElement | null) {
  audio = element
  playing = src
  for (const notify of listeners) notify()
}

function start(src: string): Promise<void> {
  audio?.pause()
  return new Promise((resolve) => {
    const element = new Audio(src)
    const done = () => {
      if (audio === element) setPlaying(null, null)
      resolve()
    }
    element.addEventListener('ended', done)
    element.addEventListener('pause', done)
    element.addEventListener('error', done)
    setPlaying(src, element)
    element.play().catch(done)
  })
}

export function stopClip(): void {
  generation++
  audio?.pause()
  setPlaying(null, null)
}

export function toggleClip(src: string): void {
  if (playing === src) return stopClip()
  generation++
  void start(src)
}

/** Plays clips one after the other. Stops as soon as someone plays or stops a clip by hand. */
export async function playSequence(sources: string[], gapMs = 500): Promise<void> {
  const mine = ++generation
  for (const src of sources) {
    await start(src)
    if (mine !== generation) return
    await new Promise((resolve) => setTimeout(resolve, gapMs))
    if (mine !== generation) return
  }
}

export function usePlayingClip(): string | null {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify)
      return () => listeners.delete(notify)
    },
    () => playing,
  )
}
