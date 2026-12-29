import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type V3 = [number, number, number]
export interface Clay {
  g: THREE.BufferGeometry
  /** A colour, or a function that paints each point. */
  c: string | ((p: THREE.Vector3) => THREE.Color)
  p?: V3; r?: V3; s?: V3
}

export const ease = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

/** Merges painted parts into one smooth mesh. Geometry that already has colours keeps them. */
export function sculpt(parts: Clay[]) {
  const at = new THREE.Vector3(), col = new THREE.Color()
  return mergeGeometries(parts.map(({ g, c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] }) => {
    const q = g.index ? g.toNonIndexed() : g.clone()
    q.deleteAttribute('uv')
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)))
    if (!q.attributes.color) {
      const pos = q.attributes.position, color = new Float32Array(pos.count * 3)
      for (let i = 0; i < pos.count; i++) (typeof c === 'string' ? col.set(c) : c(at.fromBufferAttribute(pos, i))).toArray(color, i * 3)
      q.setAttribute('color', new THREE.BufferAttribute(color, 3))
    }
    return q
  }))
}

/** A smooth tube through stations of [x, y, z, half-width, half-height], lying roughly along z or y. */
export function loft(stations: [number, number, number, number, number][], along: 'z' | 'y', rings = 28, sides = 22) {
  const line = new THREE.CatmullRomCurve3(stations.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal')
  const size = new THREE.CatmullRomCurve3(stations.map(([, , , w, h], i) => new THREE.Vector3(w, h, i * 0.01)), false, 'centripetal')
  const pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= rings; i++) {
    const p = line.getPoint(i / rings), s = size.getPoint(i / rings)
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2, u = Math.sin(a) * Math.max(0.001, s.x), v = Math.cos(a) * Math.max(0.001, s.y)
      if (along === 'z') pos.push(p.x + u, p.y + v, p.z)
      else pos.push(p.x + v, p.y, p.z + u)
      if (i < rings && j < sides) { const k = i * (sides + 1) + j, b = k + sides + 1; idx.push(k, b, k + 1, b, b + 1, k + 1) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  // Point the faces outwards whichever way the stations ran.
  const n = g.attributes.normal, mid = Math.floor(rings / 2), k = mid * (sides + 1), c = line.getPoint(mid / rings)
  const out = new THREE.Vector3().fromBufferAttribute(g.attributes.position, k).sub(c)
  if (out.dot(new THREE.Vector3().fromBufferAttribute(n, k)) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]
    g.setIndex(idx)
    g.computeVertexNormals()
  }
  // Both ends of each ring share a point, so share the normal too, or a seam shows.
  for (let i = 0; i <= rings; i++) {
    const a = i * (sides + 1), b = a + sides
    const m = new THREE.Vector3().fromBufferAttribute(n, a).add(new THREE.Vector3().fromBufferAttribute(n, b)).normalize()
    n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z)
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  return g
}

export interface Lock { from: V3; dir: V3; out: V3; len: number; w: number; root: string; tip: string; wave?: number; seed?: number }

/** One sculpted lock of hair: a flattened, tapering, gently waving strand. */
export function lock({ from, dir, out, len, w, root, tip, wave = 0.05, seed = 0 }: Lock): Clay {
  const N = 9, M = 7
  const d = new THREE.Vector3(...dir).normalize(), o = new THREE.Vector3(...out)
  o.addScaledVector(d, -o.dot(d)).normalize()
  const side = new THREE.Vector3().crossVectors(d, o), a = new THREE.Color(root), b = new THREE.Color(tip), c = new THREE.Color()
  const pos: number[] = [], col: number[] = [], idx: number[] = [], q = new THREE.Vector3()
  for (let i = 0; i <= N; i++) {
    const t = i / N, bend = Math.sin(t * 5.5 + seed) * wave * len * t
    const fat = w * Math.min(1, 0.45 + t * 2.4) * Math.sqrt(Math.max(0, 1 - t ** 2.6))
    c.lerpColors(a, b, ease(0.1, 0.95, t))
    for (let j = 0; j <= M; j++) {
      const k = (j / M) * Math.PI * 2, u = Math.cos(k), v = Math.sin(k)
      q.set(...from).addScaledVector(d, len * t).addScaledVector(side, bend + u * fat).addScaledVector(o, Math.sin(t * Math.PI) * len * 0.09 + v * fat * 0.42)
      pos.push(q.x, q.y, q.z)
      // Darker along the edges, so neighbouring locks separate.
      const edge = 0.8 + 0.2 * Math.max(0, v)
      col.push(c.r * edge, c.g * edge, c.b * edge)
      if (i < N && j < M) { const n = i * (M + 1) + j, m = n + M + 1; idx.push(n, m, n + 1, m, m + 1, n + 1) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const n = g.attributes.normal, mid = 4 * (M + 1) + 2
  if (new THREE.Vector3().fromBufferAttribute(n, mid).dot(o) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]
    g.setIndex(idx)
    g.computeVertexNormals()
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  return { g, c: '' }
}
