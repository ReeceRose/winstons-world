import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bend, solid } from './toon'

type V3 = [number, number, number]
type At<T> = (p: THREE.Vector3) => T
export interface FurPart {
  g: THREE.BufferGeometry
  /** Colour and hair length can vary over the surface. Hair is in metres; 0 is bare. */
  c: string | At<string>
  hair?: number | At<number>
  p?: V3; r?: V3; s?: V3
}

export const furTime = { value: 0 }

/** Merges parts for a furry mesh. Low flow values on an axis make strands run along it. */
export function groom(parts: FurPart[], flow: V3) {
  const at = new THREE.Vector3(), col = new THREE.Color()
  return mergeGeometries(parts.map(({ g, c, hair = 0, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] }) => {
    const q = g.index ? g.toNonIndexed() : g.clone()
    q.deleteAttribute('uv')
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)))
    const pos = q.attributes.position, n = pos.count
    const color = new Float32Array(n * 3), fur = new Float32Array(n * 3), len = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      at.fromBufferAttribute(pos, i)
      col.set(typeof c === 'string' ? c : c(at)).toArray(color, i * 3)
      len[i] = typeof hair === 'number' ? hair : hair(at)
      fur.set([at.x * flow[0], at.y * flow[1], at.z * flow[2]], i * 3)
    }
    q.setAttribute('color', new THREE.BufferAttribute(color, 3))
    q.setAttribute('fur', new THREE.BufferAttribute(fur, 3))
    q.setAttribute('hair', new THREE.BufferAttribute(len, 1))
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

/**
 * Real-looking fur: the same surface drawn several times, each copy a little
 * further out with more of it cut away, so what is left reads as strands.
 */
function furMaterial(shells: number, comb: V3) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true })
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = furTime
    s.uniforms.uComb = { value: new THREE.Vector3(...comb) }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 fur; attribute float hair;
        uniform float uTime; uniform vec3 uComb;
        varying vec3 vFur; varying float vShell; varying float vHair;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vShell = float(gl_InstanceID + 1) / ${shells.toFixed(1)};
        vFur = fur; vHair = hair;
        vec3 droop = uComb * vShell * vShell;
        droop.x += sin(uTime * 3.0 + position.y * 7.0 + position.z * 5.0) * 0.12 * vShell;
        transformed += (normalize(objectNormal) * 0.8 + droop) * hair * vShell;`)
    bend(s)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFur; varying float vShell; varying float vHair;
        float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float strands(vec3 x) {
          vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float tuft = strands(vFur);
        if (vHair < 0.004 || tuft < 0.1 + vShell * 0.66) discard;
        diffuseColor.rgb *= mix(0.78, 1.2, vShell) * (0.93 + 0.14 * strands(vFur * 0.31));`)
  }
  m.customProgramCacheKey = () => `fur${shells}`
  return m
}

export function furry(geo: THREE.BufferGeometry, comb: V3, shells = 12) {
  const g = new THREE.Group()
  const base = solid(geo)
  base.frustumCulled = false
  const coat = new THREE.InstancedMesh(geo, furMaterial(shells, comb), shells)
  for (let i = 0; i < shells; i++) coat.setMatrixAt(i, new THREE.Matrix4())
  coat.frustumCulled = false
  coat.receiveShadow = true
  g.add(base, coat)
  return g
}
