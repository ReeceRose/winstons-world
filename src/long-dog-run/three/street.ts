import * as THREE from 'three'
import { LANE, STAGE_LEN } from '../layout'
import { lampGlow, lampPool, Sky } from './sky'
import { curved, paint, solid } from './toon'
import { fences, heaps, hedges, houses, kerbs, lamps, pathMap, snowMap, trees } from './town'

const SPAN = 208

const stones = curved({ map: pathMap }), snow = curved({ map: snowMap })
const paths = [stones, stones, snow]
export const lawns = ['#86ba58', '#6e8f55', '#eef2ff'].map((color) => curved({ color }))

/** Which stretch a point along the street belongs to. */
export const themeAt = (z: number) => Math.floor(Math.max(0, z) / STAGE_LEN) % 3

interface Slot { o: THREE.Object3D; z: number; theme: number; skin?: (theme: number) => void }

/** Houses, trees and fences. Slots move forward as they pass behind the camera, and dress for wherever they land. */
export class Street {
  sky: Sky
  private slots: Slot[] = []

  constructor(scene: THREE.Scene, private world: THREE.Group) {
    this.sky = new Sky(scene)
    this.sky.sun.target.position.set(0, 0, -7)

    const put = (o: THREE.Object3D, x: number, z: number, skin?: Slot['skin']) => { o.position.x = x; world.add(o); this.slots.push({ o, z, theme: -1, skin }) }
    const shape = (list: THREE.BufferGeometry[], x: number, z: number, shadow = true) => {
      const m = solid(list[0], paint)
      m.castShadow = shadow
      put(m, x, z, (t) => { m.geometry = list[t] })
      return m
    }
    const flat = (w: number, mats: THREE.Material[], y: number, z: number) => {
      const m = solid(w > 20 ? wide : narrow, mats[0])
      m.castShadow = false
      m.position.y = y
      put(m, 0, z, (t) => { m.material = mats[t] })
    }
    const wide = new THREE.PlaneGeometry(110, 8, 1, 4).rotateX(-Math.PI / 2), narrow = new THREE.PlaneGeometry(LANE * 3, 8, 1, 4).rotateX(-Math.PI / 2)
    const pool = new THREE.PlaneGeometry(7, 7, 4, 4).rotateX(-Math.PI / 2)
    for (let i = 0; i < SPAN / 8; i++) {
      const z = i * 8 - 16
      flat(110, lawns, -0.09, z)
      flat(7, paths, 0.002, z)
      shape(kerbs, 0, z, false)
      for (const side of [-1, 1]) {
        shape(fences, side * 5.4, z, false)
        if ((i + (side > 0 ? 1 : 0)) % 2) shape(hedges, side * 6.3, z)
        if ((i * 5 + side) % 4 === 0) shape(heaps, side * 4.55, z + 1.5).rotation.y = -side * 0.5
        const tree = shape(trees[(i * 2 + (side > 0 ? 1 : 0)) % 3], side * (7.6 + (i % 3) * 0.5), z + 3)
        tree.scale.setScalar(0.85 + ((i * 7 + side) % 5) * 0.09)
        tree.rotation.y = i * 1.3
        if (i % 2 === (side > 0 ? 1 : 0)) {
          const lamp = shape(lamps, side * 4.75, z), glow = new THREE.Sprite(lampGlow), light = new THREE.Mesh(pool, lampPool)
          glow.position.y = 3.7
          glow.scale.setScalar(2.6)
          light.position.set(-side * 1.1, 0.06, 0)
          lamp.add(glow, light)
        }
        if (i % 2 === 0) shape(houses[(i / 2 + (side > 0 ? 2 : 0)) % 4], side * 14, z + 5).rotation.y = side > 0 ? Math.PI : 0
      }
    }
  }

  /** behind is how much street to keep at his back: lots at the start screen, little on a run. */
  update(d: number, dt: number, behind: number, pose: number, camera: THREE.Camera) {
    for (const s of this.slots) {
      while (s.z < d - behind) s.z += SPAN
      while (s.z >= d - behind + SPAN) s.z -= SPAN
      s.o.position.z = -s.z
      // Past here the haze hides everything.
      s.o.visible = s.z - d < 100
      const theme = themeAt(s.z)
      if (theme !== s.theme) { s.theme = theme; s.skin?.(theme) }
    }
    // Keep the sun on whichever side the camera is, so his face is lit at the start screen.
    this.sky.sun.position.set(-9, 11, 5 - pose * 14)
    this.sky.update(d / STAGE_LEN, dt, camera, 9, 30 + pose * 16)
  }

  dispose() { this.world.clear(); this.sky.dispose() }
}
