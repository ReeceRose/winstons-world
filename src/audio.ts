import { save } from './save'

let ac: AudioContext | undefined

/** Browsers only allow sound after a tap or key press, so call this from input handlers. */
export function unlockAudio() {
  ac ??= new AudioContext()
  // iOS also reports 'interrupted' after a call or app switch.
  if (ac.state !== 'running') void ac.resume()
}

function tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0) {
  if (!ac || save.muted) return
  const t = ac.currentTime + delay
  const o = ac.createOscillator()
  const g = ac.createGain()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(ac.destination)
  o.start(t)
  o.stop(t + dur)
}

function noise(freq: number, dur: number, vol: number) {
  if (!ac || save.muted) return
  const buf = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2
  const src = ac.createBufferSource()
  src.buffer = buf
  const f = ac.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = freq
  const g = ac.createGain()
  g.gain.value = vol
  src.connect(f).connect(g).connect(ac.destination)
  src.start()
}

export const sfx = {
  jump: () => tone('sine', 280, 620, 0.16, 0.14),
  treat: () => tone('triangle', 880, 1320, 0.09, 0.1),
  munch: () => { tone('square', 200, 120, 0.07, 0.06); tone('sine', 260, 720, 0.24, 0.14, 0.07) },
  bark: () => { tone('sawtooth', 520, 230, 0.1, 0.14); tone('sawtooth', 560, 240, 0.12, 0.14, 0.17) },
  bump: () => { noise(500, 0.25, 0.5); tone('sawtooth', 700, 300, 0.18, 0.08, 0.04) },
  splash: () => noise(1800, 0.45, 0.4),
  dig: () => noise(900, 0.09, 0.22),
  boing: () => tone('sine', 190, 420, 0.14, 0.2),
  /** A racket meeting a ball. */
  pock: () => { noise(2600, 0.06, 0.45); tone('triangle', 620, 280, 0.08, 0.2) },
  squeak: () => { tone('square', 900, 1500, 0.07, 0.05); tone('square', 1400, 800, 0.09, 0.05, 0.08) },
  zoom: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f * 1.02, 0.16, 0.14, i * 0.07)),
  over: () => [440, 392, 330].forEach((f, i) => tone('triangle', f, f * 0.97, 0.26, 0.13, i * 0.18)),
}

// A bouncy little loop: C, A minor, F, G. Numbers are semitones above C3, null is a rest.
const CHORDS = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]]
const TUNE = [
  24, null, 28, null, 31, 28, null, 26, 24, null, 21, null, 24, null, 28, null,
  29, null, 28, 26, null, 24, null, 21, 23, null, 26, null, 31, null, 29, 26,
]
const STEP = 60 / 128 / 2
const hz = (n: number) => 130.8 * 2 ** (n / 12)
let ticker = 0, step = 0, due = 0

function note(type: OscillatorType, semitone: number, at: number, dur: number, vol: number) {
  const o = ac!.createOscillator(), g = ac!.createGain()
  o.type = type
  o.frequency.value = hz(semitone)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g).connect(ac!.destination)
  o.start(at)
  o.stop(at + dur + 0.02)
}

/** One note now, for games where the player makes the music. */
export function pluck(semitone: number, lead: boolean) {
  if (!ac || save.muted) return
  note(lead ? 'sine' : 'triangle', semitone, ac.currentTime + 0.005, lead ? 0.34 : 0.2, lead ? 0.16 : semitone < 0 ? 0.14 : 0.035)
}

export const music = {
  start() {
    if (ticker) return
    step = due = 0
    ticker = window.setInterval(() => {
      if (!ac || ac.state !== 'running') return
      due = Math.max(due, ac.currentTime + 0.05)
      // Queue a little ahead, so a slow frame never makes it stutter.
      for (; due < ac.currentTime + 0.3; due += STEP, step++) {
        if (save.muted) continue
        const bar = Math.floor(step / 8) % 4, beat = step % 8, chord = CHORDS[bar], tune = TUNE[step % 32]
        if (beat % 4 === 0) note('triangle', chord[0] - 12, due, 0.3, 0.13)
        if (beat % 4 === 2) for (const n of chord) note('triangle', n + 12, due, 0.13, 0.03)
        // The tune sits out every third time round.
        if (tune !== null && Math.floor(step / 32) % 3 !== 2) note('sine', tune, due, 0.24, 0.055)
      }
    }, 90)
  },
  stop() { clearInterval(ticker); ticker = 0 },
}
