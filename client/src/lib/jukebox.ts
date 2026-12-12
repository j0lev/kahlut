// Music and sound effects for the presentation screen, synthesised with the Web Audio API.
// No audio files: every note below is an oscillator or a burst of noise.

import { useSyncExternalStore } from 'react'

export type Track = 'lobby' | 'think'

const MUTE_KEY = 'kahluht.muted'
/** Notes are scheduled this far ahead, so a throttled timer in a background window cannot starve the music. */
const LOOKAHEAD = 1.4

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

type ToneOptions = { type?: OscillatorType; gain?: number; attack?: number; glideTo?: number; cutoff?: number }
type NoiseOptions = { gain?: number; highpass?: number; lowpass?: number }

/** One bar of harmony: bass note and the chord above it (MIDI numbers). */
type Chord = { bass: number; tones: [number, number, number] }

const LOBBY_CHORDS: Chord[] = [
  { bass: 36, tones: [60, 64, 67] }, // C
  { bass: 33, tones: [57, 60, 64] }, // Am
  { bass: 41, tones: [60, 65, 69] }, // F
  { bass: 43, tones: [59, 62, 67] }, // G
]
/** The lobby tune: [step within the 4-bar phrase, MIDI note, length in steps]. */
const LOBBY_LEAD: [number, number, number][] = [
  [0, 76, 2], [3, 79, 2], [6, 81, 2], [8, 79, 3], [12, 76, 2], [14, 74, 2],
  [16, 72, 3], [20, 76, 2], [24, 72, 5],
  [32, 77, 2], [35, 81, 2], [38, 84, 2], [40, 81, 3], [44, 77, 2], [46, 76, 2],
  [48, 74, 3], [52, 79, 2], [54, 83, 2], [56, 86, 5],
]
const THINK_CHORDS: Chord[] = [
  { bass: 33, tones: [57, 60, 64] }, // Am
  { bass: 33, tones: [57, 60, 64] }, // Am
  { bass: 29, tones: [57, 60, 65] }, // F
  { bass: 28, tones: [56, 59, 64] }, // E
]
const TEMPO: Record<Track, number> = { lobby: 112, think: 126 }

class Jukebox {
  muted = false
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private music: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private track: Track | null = null
  private pump: number | null = null
  private step = 0
  private nextTime = 0
  private readonly listeners = new Set<() => void>()

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1'
    } catch {
      // storage unavailable: start unmuted
    }
  }

  /** Browsers only allow sound after a click or key press; call this from one. */
  unlock(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return
      const ctx = new Ctx()
      const master = ctx.createGain()
      master.gain.value = this.muted ? 0 : 0.85
      const limiter = ctx.createDynamicsCompressor()
      master.connect(limiter).connect(ctx.destination)
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.ctx = ctx
      this.master = master
      this.noiseBuffer = noise
    }
    void this.ctx.resume()
    // A track asked for before sound was allowed starts now.
    if (this.track && this.pump === null) {
      const wanted = this.track
      this.track = null
      this.play(wanted)
    }
  }

  toggleMute(): void {
    this.muted = !this.muted
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0')
    } catch {
      // not persisted, still muted for this session
    }
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.02)
    for (const notify of this.listeners) notify()
  }

  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => this.listeners.delete(notify)
  }

  // ── music ──────────────────────────────────────────────────────────────────

  play(track: Track | null): void {
    if (track === this.track) return
    this.track = track
    if (this.pump !== null) clearInterval(this.pump)
    this.pump = null
    const { ctx, master } = this
    if (!ctx || !master) return

    // Fade out whatever is already scheduled on the old bus, then start the new track on a fresh one.
    if (this.music) {
      const old = this.music
      old.gain.setTargetAtTime(0, ctx.currentTime, 0.04)
      setTimeout(() => old.disconnect(), 400)
      this.music = null
    }
    if (!track) return
    this.music = ctx.createGain()
    this.music.gain.value = 0.42
    this.music.connect(master)
    this.step = 0
    this.nextTime = ctx.currentTime + 0.1
    const run = () => this.schedule(track)
    this.pump = window.setInterval(run, 200)
    run()
  }

  private schedule(track: Track): void {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    const stepLength = 60 / TEMPO[track] / 4
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      if (track === 'lobby') this.lobbyStep(this.step, this.nextTime, stepLength)
      else this.thinkStep(this.step, this.nextTime, stepLength)
      this.step++
      this.nextTime += stepLength
    }
  }

  private lobbyStep(step: number, t: number, len: number): void {
    const bus = this.music!
    const inBar = step % 16
    const chord = LOBBY_CHORDS[Math.floor(step / 16) % 4]!

    if (inBar % 4 === 0) this.kick(t, bus)
    if (inBar === 4 || inBar === 12) this.noise(t, 0.12, { gain: 0.3, highpass: 1500 }, bus)
    if (inBar % 2 === 1) this.noise(t, 0.03, { gain: 0.07, highpass: 7000 }, bus)
    if (inBar % 4 === 2) this.noise(t, 0.09, { gain: 0.13, highpass: 6000 }, bus)

    const bassLine: Record<number, number> = { 0: 0, 3: 0, 6: 12, 8: 0, 11: 0, 14: 7 }
    const bass = bassLine[inBar]
    if (bass !== undefined) {
      this.tone(t, hz(chord.bass + bass), len * 1.6, { type: 'square', gain: 0.2, cutoff: 500 }, bus)
    }

    if (inBar % 2 === 0) {
      const order = [0, 1, 2, 3, 2, 1, 2, 3]
      const pick = order[inBar / 2]!
      const note = pick === 3 ? chord.tones[0] + 12 : chord.tones[pick]!
      this.tone(t, hz(note), len * 1.3, { type: 'triangle', gain: 0.13 }, bus)
    }

    // The tune sits out every other phrase so the loop keeps breathing.
    const phrase = step % 128
    if (phrase >= 64) {
      for (const [at, midi, steps] of LOBBY_LEAD) {
        if (at === phrase - 64) this.tone(t, hz(midi), len * steps * 0.9, { type: 'square', gain: 0.085, cutoff: 2600 }, bus)
      }
    }
  }

  private thinkStep(step: number, t: number, len: number): void {
    const bus = this.music!
    const inBar = step % 16
    const chord = THINK_CHORDS[Math.floor(step / 16) % 4]!

    if (inBar === 0 || inBar === 8 || inBar === 10) this.kick(t, bus)
    if (inBar === 4 || inBar === 12) this.tone(t, 1800, 0.03, { type: 'square', gain: 0.07 }, bus)
    this.noise(t, 0.025, { gain: inBar % 4 === 2 ? 0.11 : 0.05, highpass: 8000 }, bus)

    if (inBar % 2 === 0) this.tone(t, hz(chord.bass + 12), len * 0.9, { type: 'sawtooth', gain: 0.17, cutoff: 420 }, bus)

    const arp = [0, 1, 2, 1]
    const note = chord.tones[arp[inBar % 4]!]! + (inBar >= 8 ? 12 : 0)
    this.tone(t, hz(note), len * 0.9, { type: 'triangle', gain: 0.1 }, bus)
  }

  // ── effects ────────────────────────────────────────────────────────────────

  join(): void {
    const t = this.now()
    if (t === null) return
    this.tone(t, 880, 0.07, { type: 'square', gain: 0.12, cutoff: 3000 })
    this.tone(t + 0.07, 1318.5, 0.12, { type: 'square', gain: 0.12, cutoff: 3000 })
  }

  tick(urgent = false): void {
    const t = this.now()
    if (t === null) return
    this.tone(t, urgent ? 1500 : 1100, 0.05, { type: 'sine', gain: 0.3, glideTo: 700 })
  }

  whoosh(): void {
    const t = this.now()
    if (t === null) return
    this.noise(t, 0.45, { gain: 0.22, highpass: 500, lowpass: 5000 })
    this.tone(t, 220, 0.35, { type: 'sine', gain: 0.12, glideTo: 880 })
  }

  timeUp(): void {
    const t = this.now()
    if (t === null) return
    this.tone(t, 392, 0.6, { type: 'sawtooth', gain: 0.22, glideTo: 98, cutoff: 1400 })
    this.noise(t, 0.3, { gain: 0.2, lowpass: 2500 })
  }

  reveal(): void {
    const t = this.now()
    if (t === null) return
    ;[72, 76, 79, 84].forEach((midi, i) => {
      this.tone(t + i * 0.075, hz(midi), 0.5, { type: 'triangle', gain: 0.2 })
      this.tone(t + i * 0.075, hz(midi + 12), 0.3, { type: 'sine', gain: 0.07 })
    })
  }

  /** A chapter's title card: a rising sweep, a clack for each title key as it lands, then a chord. */
  chapter(keys: number): void {
    const t = this.now()
    if (t === null) return
    this.noise(t, 0.8, { gain: 0.14, highpass: 1500, lowpass: 7000 })
    this.tone(t, 110, 0.85, { type: 'sawtooth', gain: 0.09, glideTo: 440, cutoff: 1400 })
    // In step with the key-drop animation of the title card.
    for (let i = 0; i < keys; i++) {
      const at = t + 0.9 + i * 0.16
      this.noise(at, 0.07, { gain: 0.32, highpass: 1800 })
      this.kick(at)
    }
    const hit = t + 0.95 + keys * 0.16
    for (const midi of [55, 59, 62, 67, 71]) this.tone(hit, hz(midi), 1.8, { type: 'triangle', gain: 0.1, attack: 0.01 })
    this.tone(hit, hz(43), 1.3, { type: 'sawtooth', gain: 0.12, cutoff: 700 })
    this.noise(hit, 1.1, { gain: 0.14, highpass: 4000 })
  }

  /** A roll that swells for `seconds`, ending in a crash. */
  drumroll(seconds: number): void {
    const t = this.now()
    if (t === null) return
    const hits = Math.floor(seconds / 0.05)
    for (let i = 0; i < hits; i++) {
      this.noise(t + i * 0.05, 0.05, { gain: 0.06 + 0.2 * (i / hits), highpass: 900, lowpass: 5000 })
    }
    this.crash(t + seconds)
  }

  fanfare(): void {
    const t = this.now()
    if (t === null) return
    const run: [number, number, number][] = [
      [0, 67, 0.14], [0.15, 72, 0.14], [0.3, 76, 0.14], [0.45, 79, 0.28], [0.78, 76, 0.14], [0.93, 79, 1.3],
    ]
    for (const [at, midi, length] of run) {
      this.tone(t + at, hz(midi), length, { type: 'sawtooth', gain: 0.17, cutoff: 3200, attack: 0.01 })
      this.tone(t + at, hz(midi - 12), length, { type: 'square', gain: 0.07, cutoff: 1800 })
    }
    for (const midi of [60, 64, 67, 72]) this.tone(t + 0.93, hz(midi), 1.4, { type: 'triangle', gain: 0.11 })
    this.kick(t + 0.93)
    this.crash(t + 0.93)
  }

  private crash(t: number): void {
    this.noise(t, 1.3, { gain: 0.3, highpass: 3500 })
    this.kick(t)
  }

  // ── voices ─────────────────────────────────────────────────────────────────

  /** Current audio time, or null while sound is not available (never unlocked, or suspended). */
  private now(): number | null {
    return this.ctx && this.ctx.state === 'running' ? this.ctx.currentTime : null
  }

  private tone(t: number, frequency: number, length: number, options: ToneOptions = {}, out?: AudioNode): void {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    const amp = ctx.createGain()
    const peak = options.gain ?? 0.2
    osc.type = options.type ?? 'sine'
    osc.frequency.setValueAtTime(frequency, t)
    if (options.glideTo) osc.frequency.exponentialRampToValueAtTime(options.glideTo, t + length)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(peak, t + (options.attack ?? 0.005))
    amp.gain.exponentialRampToValueAtTime(0.0001, t + length)

    let tail: AudioNode = osc
    if (options.cutoff) {
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = options.cutoff
      tail = tail.connect(filter)
    }
    tail.connect(amp).connect(out ?? this.master!)
    osc.start(t)
    osc.stop(t + length + 0.05)
  }

  private noise(t: number, length: number, options: NoiseOptions = {}, out?: AudioNode): void {
    const ctx = this.ctx!
    const source = ctx.createBufferSource()
    source.buffer = this.noiseBuffer
    source.loop = true
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(options.gain ?? 0.2, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + length)

    let tail: AudioNode = source
    for (const [type, frequency] of [['highpass', options.highpass], ['lowpass', options.lowpass]] as const) {
      if (!frequency) continue
      const filter = ctx.createBiquadFilter()
      filter.type = type
      filter.frequency.value = frequency
      tail = tail.connect(filter)
    }
    tail.connect(amp).connect(out ?? this.master!)
    source.start(t)
    source.stop(t + length + 0.05)
  }

  private kick(t: number, out?: AudioNode): void {
    this.tone(t, 150, 0.16, { type: 'sine', gain: 0.5, glideTo: 45, attack: 0.002 }, out)
  }
}

export const jukebox = new Jukebox()

export function useMuted(): boolean {
  return useSyncExternalStore(jukebox.subscribe, () => jukebox.muted)
}
