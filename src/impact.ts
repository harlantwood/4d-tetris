import * as T from 'three'
import type { Point } from './engine'

// Reuse one particle buffer for every landing. Its vertices live in the
// unrotated scene so even a piece spanning three wells can make one burst.
export function impact(scene: T.Scene, texture: T.Texture) {
  const count = 96
  const geometry = new T.BufferGeometry()
  const origin = new Float32Array(count * 3)
  const velocity = new Float32Array(count * 3)
  const points = new T.BufferAttribute(new Float32Array(count * 3), 3)
  geometry.setAttribute('position', points)
  const material = new T.PointsMaterial({
    map: texture,
    size: 0.15,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const sparks = new T.Points(geometry, material)
  sparks.frustumCulled = false
  sparks.visible = false
  scene.add(sparks)
  let start = 0,
    duration = 0
  function launch(
    now: number,
    cells: Point[],
    groups: T.Group[],
    distance: number,
    color: string,
    clear: boolean,
  ) {
    start = now
    duration = clear ? 720 : 420
    material.color.set(color).lerp(new T.Color(0xffffff), 0.42)
    material.size = clear ? 0.26 : 0.17
    sparks.visible = true
    for (let i = 0; i < count; i++) {
      const p = cells[i % cells.length]
      const v = new T.Vector3(p.x - 1, p.y - 4.5 - distance, p.z - 1)
      groups[p.w].localToWorld(v).toArray(origin, i * 3)
      velocity[i * 3] = (Math.random() - 0.5) * (clear ? 7 : 2.7)
      velocity[i * 3 + 1] = Math.random() * (clear ? 4.8 : 2.1)
      velocity[i * 3 + 2] = Math.random() * 1.7
    }
  }
  function tick(now: number) {
    if (!sparks.visible) return false
    const t = (now - start) / duration
    if (t >= 1) {
      sparks.visible = false
      return false
    }
    material.opacity = (1 - t) ** 2
    for (let i = 0; i < count * 3; i++)
      points.array[i] = origin[i] + velocity[i] * t - (i % 3 === 1 ? 2.3 * t * t : 0)
    points.needsUpdate = true
    return true
  }
  return {
    sparks,
    launch,
    tick,
    cancel() {
      sparks.visible = false
    },
  }
}
