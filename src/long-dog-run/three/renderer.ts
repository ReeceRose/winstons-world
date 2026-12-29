import * as THREE from 'three'

let renderer: THREE.WebGLRenderer | undefined

/** 0 is full quality. Slower phones step down, and stay down for the visit. */
let quality = 0
const PIXEL_RATIO = [2, 1.5, 1]
let frameAvg = 1 / 60, frames = 0

/** One WebGL context, shared by the run and the garden. */
export function shared(canvas: HTMLCanvasElement) {
  if (renderer) return renderer
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.12
  fit()
  return renderer
}

export function fit() {
  renderer?.setPixelRatio(Math.min(devicePixelRatio || 1, PIXEL_RATIO[quality]))
  renderer?.setSize(innerWidth, innerHeight, false)
}

/** Drops resolution if the phone can't hold about 48 frames a second. */
export function adapt(dt: number) {
  if (dt <= 0) return
  frameAvg += (dt - frameAvg) * 0.03
  if (++frames < 150 || quality >= PIXEL_RATIO.length - 1 || frameAvg < 1 / 48) return
  quality++
  frames = 0
  frameAvg = 1 / 60
  fit()
}
