import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Curves the world away over the horizon. Every material needs this, or things float. */
export function bend(s: { vertexShader: string }) {
  s.vertexShader = s.vertexShader.replace(
    '#include <project_vertex>',
    `#include <project_vertex>
    mvPosition.y -= 0.0016 * mvPosition.z * mvPosition.z * step(mvPosition.z, 0.0);
    gl_Position = projectionMatrix * mvPosition;`,
  )
}

/** Lambert material that curves the world away over the horizon. */
export function curved(params: THREE.MeshLambertMaterialParameters = {}) {
  const m = new THREE.MeshLambertMaterial(params)
  m.onBeforeCompile = bend
  return m
}

export const paint = curved({ vertexColors: true })

export interface Part { g: THREE.BufferGeometry; c: string; p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number]
  /** Above 1 looks lit from inside. */
  k?: number }

/** Bakes coloured parts into one geometry, so each prop is a single draw call. */
export function bake(parts: Part[]) {
  return mergeGeometries(parts.map(({ g, c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], k: lit = 1 }) => {
    const q = g.index ? g.toNonIndexed() : g.clone()
    q.deleteAttribute('uv')
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)))
    const col = new THREE.Color(c), n = q.attributes.position.count, a = new Float32Array(n * 3)
    // Lighter on top, darker underneath: cheap soft shading.
    const nor = q.attributes.normal
    for (let i = 0; i < n; i++) { const k = lit > 1 ? lit : 0.93 + nor.getY(i) * 0.11; a.set([col.r * k, col.g * k, col.b * k], i * 3) }
    q.setAttribute('color', new THREE.BufferAttribute(a, 3))
    return q
  }))
}

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
export const ball = (r: number, detail = 14) => new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7))
export const tube = (a: number, b: number, h: number, n = 14) => new THREE.CylinderGeometry(a, b, h, n)
export const cone = (r: number, h: number, n = 14) => new THREE.ConeGeometry(r, h, n)

export function solid(geo: THREE.BufferGeometry, mat: THREE.Material = paint) {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = m.receiveShadow = true
  return m
}
