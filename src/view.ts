import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { blocks } from './blocks'
import { colors, type Game, type Point } from './engine'
import { impact } from './impact'
import { sky } from './sky'

const cyan = '#52f5ff',
  violet = '#9084ff'
const edge = new T.EdgesGeometry(new T.BoxGeometry(0.96, 0.96, 0.96))
const halo = new T.CanvasTexture(
  (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [t, a] of [
      [0, 1],
      [0.18, 0.66],
      [0.5, 0.19],
      [1, 0],
    ])
      g.addColorStop(t, 'rgba(255,255,255,' + a + ')')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    return c
  })(),
)

function light(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color: string,
  opacity: number,
) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color,
      opacity,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sprite.scale.set(w, h, 1)
  sprite.position.set(x, y, z)
  parent.add(sprite)
  return sprite
}

function lines(group: T.Object3D, points: number[], color: string, opacity: number) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const line = new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({ color, opacity, transparent: true, depthWrite: false }),
  )
  group.add(line)
  return line
}

function frame(y: number, r: number) {
  return [-r, y, -r, r, y, -r, r, y, -r, r, y, r, r, y, r, -r, y, r, -r, y, r, -r, y, -r]
}

function well() {
  const group = new T.Group()
  const stack = blocks(90, false)
  const reflection = blocks(18, true)
  reflection.mesh.scale.y = -1
  reflection.mesh.position.y = -10.64
  group.add(stack.mesh, reflection.mesh)
  const glass = new T.Mesh(
    new T.BoxGeometry(3, 10, 3),
    new T.MeshBasicMaterial({
      color: '#757bff',
      transparent: true,
      opacity: 0.055,
      depthWrite: false,
      side: T.BackSide,
    }),
  )
  group.add(glass)
  const grid: number[] = [],
    posts: number[] = [],
    ticks: number[] = []
  for (let i = -5; i <= 5; i++) {
    grid.push(-1.5, i, -1.5, 1.5, i, -1.5, -1.5, i, -1.5, -1.5, i, 1.5)
    for (const x of [-1.5, 1.5])
      for (const z of [-1.5, 1.5]) {
        ticks.push(x, i, z, x * 0.945, i, z, x, i, z, x, i, z * 0.945)
        if (i === -5) posts.push(x, -5, z, x, 5, z)
      }
  }
  for (const t of [-0.5, 0.5]) {
    grid.push(
      t,
      -5,
      -1.5,
      t,
      5,
      -1.5,
      -1.5,
      -5,
      t,
      -1.5,
      5,
      t,
      t,
      -4.99,
      -1.5,
      t,
      -4.99,
      1.5,
      -1.5,
      -4.99,
      t,
      1.5,
      -4.99,
      t,
    )
  }
  const lattice = lines(group, grid, violet, 0.26)
  const rails = lines(group, posts, violet, 0.7)
  const marks = lines(group, ticks, violet, 0.9)
  const rim = lines(group, frame(5, 1.5), violet, 0.96)
  const base = lines(group, frame(-4.99, 1.51), violet, 1)
  function layer(width: number, h: number, y: number, color: string) {
    const mesh = new T.Mesh(
      new RoundedBoxGeometry(width, h, width, 2, 0.065),
      new T.MeshBasicMaterial({ color }),
    )
    mesh.position.y = y
    group.add(mesh)
    return mesh
  }
  layer(3.38, 0.22, -5.27, '#0c1026')
  const strip = layer(3.36, 0.063, -5.19, violet)
  layer(3.4, 0.15, -5.1, '#222a4c')
  const trim = lines(group, frame(-5.027, 1.656), violet, 0.84)
  const glints: T.Sprite[] = []
  for (const x of [-1.5, 1.5])
    for (const z of [-1.5, 1.5]) {
      glints.push(light(group, x, 5, z, 0.58, 0.58, violet, 0.7))
      glints.push(light(group, x, -5, z, 1.2, 0.65, violet, 0.6))
    }
  const pool = light(group, 0, -5.52, 0, 8.6, 2.5, violet, 0.46)
  const aura = light(group, 0, 0, -2.4, 8, 14, violet, 0.1)
  function select(on: boolean) {
    const color = on ? cyan : violet
    for (const obj of [lattice, rails, marks, rim, base, trim, strip, pool, aura, ...glints])
      obj.material.color.set(color)
    rails.material.opacity = on ? 0.98 : 0.64
    lattice.material.opacity = on ? 0.26 : 0.21
    aura.material.opacity = on ? 0.14 : 0.08
    glass.material.color.set(on ? '#3188bd' : '#827eff')
    glass.material.opacity = on ? 0.1 : 0.068
  }
  return { group, stack, reflection, select, pool }
}

export function createView(canvas: HTMLCanvasElement, game: Game) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  camera.position.z = 30
  const scene = new T.Scene()
  const burst = impact(scene, halo)
  const wells = [well(), well(), well()]
  const labels = [...document.querySelectorAll<HTMLElement>('.slice')]
  const shifts = [...document.querySelectorAll<HTMLElement>('.shift')]
  const mobile = matchMedia('(max-width:850px)')
  let angle = -0.49,
    tilt = 0.34,
    spacing = 0,
    scale = 0,
    offset = 0
  for (const { group } of wells) scene.add(group)
  const active = blocks(4, false)
  const floating = new T.Group()
  floating.add(active.mesh)
  scene.add(floating)
  const glows = Array.from({ length: 4 }, () => light(floating, 0, 0, 0, 3.8, 3.8, cyan, 0.36))
  const guideMat = new T.LineBasicMaterial({
    color: cyan,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  })
  const ghosts = glows.map(() => new T.LineSegments(edge, guideMat))
  const ghostFill = new T.MeshBasicMaterial({
    color: cyan,
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
  })
  const fill = new T.BoxGeometry(0.96, 0.96, 0.96)
  for (const ghost of ghosts) ghost.add(new T.Mesh(fill, ghostFill))
  const motes = new T.BufferGeometry()
  const positions = new Float32Array(150 * 3)
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = (Math.random() - 0.5) * 36
    positions[i + 1] = (Math.random() - 0.5) * 16
    positions[i + 2] = Math.random() * 5 - 3
  }
  motes.setAttribute('position', new T.BufferAttribute(positions, 3))
  const dust = new T.Points(
    motes,
    new T.PointsMaterial({
      color: '#92ccff',
      size: 0.082,
      map: halo,
      transparent: true,
      opacity: 0.74,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  scene.add(dust)
  let from: Point[] = [],
    to: Point[] = [],
    start = 0,
    animation = 0,
    flash = -1000
  let moving = false
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function layout() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8, Math.sqrt(4e6 / (w * h))))
    renderer.setSize(w, h, false)
    scale = Math.min(h / 13.4, w / (mobile.matches ? 14.35 : 17.2))
    spacing = Math.min(w * 0.319, scale * 7.18)
    offset = Math.min(0.55, (h / scale) * 0.046)
    camera.left = -w / scale / 2
    camera.right = -camera.left
    camera.top = h / scale / 2
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    if (scene.background instanceof T.Texture) scene.background.dispose()
    const texture = new T.CanvasTexture(sky(w, h))
    texture.colorSpace = T.SRGBColorSpace
    scene.background = texture
    wells.forEach(({ group }, i) => {
      const x = (i - 1) * spacing
      group.position.set(x / scale, offset, 0)
      labels[i].style.left = w / 2 + x + 'px'
      labels[i].style.top = h / 2 + (6.6 - offset) * scale + Math.max(0, 15 - scale * 0.4) + 'px'
      if (i < 2) {
        shifts[i].style.left = w / 2 + x + spacing / 2 + 'px'
        shifts[i].style.top = h / 2 - offset * scale + 'px'
      }
    })
    floating.position.y = offset
    draw(performance.now())
  }
  function sync(result: number, previous: Point[]) {
    const now = performance.now()
    from = previous
    to = game.active
    start = now
    animation = result === 0 && !reduced.matches ? 125 : 0
    if (result > 0 && !reduced.matches) {
      flash = now
      const distance = previous[0].y - 4.5 - ghosts[0].position.y
      burst.launch(
        now,
        previous,
        wells.map((w) => w.group),
        distance,
        '#' + guideMat.color.getHexString(),
        result > 1,
      )
    }
    if (result !== 0) {
      for (const { stack, reflection } of wells) stack.mesh.count = reflection.mesh.count = 0
      game.board.forEach((kind, i) => {
        if (!kind) return
        const { stack, reflection } = wells[Math.floor(i / 9) % 3]
        const x = i % 3,
          y = Math.floor(i / 27),
          z = Math.floor(i / 3) % 3
        stack.add(x, y, z, kind)
        if (y < 2) reflection.add(x, y, z, kind)
      })
      for (const { stack, reflection } of wells) {
        stack.update()
        reflection.update()
      }
    }
    const color = colors[game.kind]
    guideMat.color.set(color)
    ghostFill.color.set(color)
    wells.forEach(({ select }, i) => {
      const on = !game.over && to.some((p) => p.w === i)
      select(on)
      labels[i].classList.toggle('current', on)
    })
    ghosts.forEach((ghost, i) => {
      ghost.removeFromParent()
      if (game.over || !to[i]) return
      const { x, y, z, w } = to[i]
      ghost.position.set(x - 1, y - 4.5 - game.distance, z - 1)
      wells[w].group.add(ghost)
      glows[i].material.color.set(color)
    })
    moving = true
    draw(now)
  }
  function draw(now: number) {
    const t = animation ? 1 - Math.max(0, 1 - (now - start) / animation) ** 3 : 1
    const pulse = Math.max(0, 1 - (now - flash) / 380)
    for (const { group, pool } of wells) {
      group.rotation.set(tilt, angle, 0)
      pool.material.opacity = 0.61 + pulse * 0.39
    }
    floating.rotation.set(tilt, angle, 0)
    // Counter-rotate the spacing vector so W motion stays screen-horizontal.
    const delta = new T.Vector3(spacing / scale, 0, 0).applyQuaternion(
      floating.quaternion.clone().invert(),
    )
    active.mesh.count = 0
    for (let i = 0; i < 4; i++) {
      const b = to[i],
        a = from[i] ?? b
      const glow = glows[i]
      glow.visible = !!b && !game.over
      if (!glow.visible) continue
      const w = T.MathUtils.lerp(a.w, b.w, t) - 1
      const x = T.MathUtils.lerp(a.x, b.x, t) + delta.x * w
      const y = T.MathUtils.lerp(a.y, b.y, t) + delta.y * w
      const z = T.MathUtils.lerp(a.z, b.z, t) + delta.z * w
      active.add(x, y, z, game.kind)
      glow.position.set(x - 1, y - 4.5, z - 1)
      glow.material.opacity = 0.37 + 0.055 * Math.sin(now * 0.003)
    }
    active.update()
    dust.position.y = Math.sin(now * 0.00032) * 0.32
    guideMat.opacity = 0.73 + 0.18 * Math.sin(now * 0.004)
    moving = burst.tick(now) || t < 1 || pulse > 0
    renderer.render(scene, camera)
  }
  let drag: { x: number; y: number } | null = null
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY }
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    angle += (e.clientX - drag.x) * 0.009
    tilt = T.MathUtils.clamp(tilt + (e.clientY - drag.y) * 0.007, 0.06, 1.48)
    drag = { x: e.clientX, y: e.clientY }
    moving = true
  }
  canvas.onlostpointercapture = () => {
    drag = null
  }
  new ResizeObserver(layout).observe(canvas)
  layout()
  return {
    sync,
    draw,
    get moving() {
      return moving
    },
    reset() {
      burst.cancel()
      flash = -1000
      angle = -0.49
      tilt = 0.34
    },
  }
}
