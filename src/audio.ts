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
  zoom: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f * 1.02, 0.16, 0.14, i * 0.07)),
  over: () => [440, 392, 330].forEach((f, i) => tone('triangle', f, f * 0.97, 0.26, 0.13, i * 0.18)),
}
