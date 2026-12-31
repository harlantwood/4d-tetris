import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { blocks } from './blocks'
import { colors, layers, type Game, type Point } from './engine'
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

// The inside of a well: solid walls with one colored ring per height.
function shaft() {
  const group = new T.Group()
  const box = new T.BoxGeometry(3, 10, 3)
  const shade: number[] = []
  const y = box.getAttribute('position')
  for (let i = 0; i < y.count; i++) {
    const c = new T.Color(y.getY(i) > 0 ? '#222a5c' : '#080a1c')
    shade.push(c.r, c.g, c.b)
  }
  box.setAttribute('color', new T.Float32BufferAttribute(shade, 3))
  group.add(new T.Mesh(box, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })))
  const r = 1.495,
    floor = -4.99
  layers.forEach((color, i) => lines(group, frame(i - 4.99, r), color, 0.6))
  const long: number[] = []
  for (const t of [-0.5, 0.5]) {
    for (const side of [-r, r]) long.push(t, floor, side, t, 5, side, side, floor, t, side, 5, t)
    long.push(t, floor, -r, t, floor, r, -r, floor, t, r, floor, t)
  }
  for (const x of [-r, r]) for (const z of [-r, r]) long.push(x, floor, z, x, 5, z)
  const rails = lines(group, long, violet, 0.4)
  const rim = outline(new T.EdgesGeometry(new T.BoxGeometry(3.03, 0.001, 3.03)), violet, 2.5)
  rim.position.y = 5
  group.add(rim)
  return { group, rails, rim }
}

function outline(edges: T.EdgesGeometry, color: string, width: number) {
  return new LineSegments2(
    new LineSegmentsGeometry().fromEdgesGeometry(edges),
    new LineMaterial({ color, linewidth: width }),
  )
}

function well() {
  const group = new T.Group()
  // Parts for looking in from outside. The pit view shows the shaft instead.
  const stand = new T.Group()
  const pit = shaft()
  pit.group.visible = false
  group.add(stand, pit.group)
  const stack = blocks(90, false)
  const reflection = blocks(18, true)
  reflection.mesh.scale.y = -1
  reflection.mesh.position.y = -10.64
  group.add(stack.mesh)
  stand.add(reflection.mesh)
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
  stand.add(glass)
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
  const lattice = lines(stand, grid, violet, 0.26)
  const rails = lines(stand, posts, violet, 0.7)
  const marks = lines(stand, ticks, violet, 0.9)
  const rim = lines(stand, frame(5, 1.5), violet, 0.96)
  const base = lines(stand, frame(-4.99, 1.51), violet, 1)
  function layer(width: number, h: number, y: number, color: string) {
    const mesh = new T.Mesh(
      new RoundedBoxGeometry(width, h, width, 2, 0.065),
      new T.MeshBasicMaterial({ color }),
    )
    mesh.position.y = y
    stand.add(mesh)
    return mesh
  }
  layer(3.38, 0.22, -5.27, '#0c1026')
  const strip = layer(3.36, 0.063, -5.19, violet)
  layer(3.4, 0.15, -5.1, '#222a4c')
  const trim = lines(stand, frame(-5.027, 1.656), violet, 0.84)
  const glints: T.Sprite[] = []
  for (const x of [-1.5, 1.5])
    for (const z of [-1.5, 1.5]) {
      glints.push(light(stand, x, 5, z, 0.58, 0.58, violet, 0.7))
      glints.push(light(stand, x, -5, z, 1.2, 0.65, violet, 0.6))
    }
  const pool = light(stand, 0, -5.52, 0, 8.6, 2.5, violet, 0.46)
  const aura = light(stand, 0, 0, -2.4, 8, 14, violet, 0.1)
  function select(on: boolean) {
    const color = on ? cyan : violet
    for (const obj of [
      lattice,
      rails,
      marks,
      rim,
      base,
      trim,
      strip,
      pit.rails,
      pit.rim,
      pool,
      aura,
      ...glints,
    ])
      obj.material.color.set(color)
    rails.material.opacity = on ? 0.98 : 0.64
    lattice.material.opacity = on ? 0.26 : 0.21
    aura.material.opacity = on ? 0.14 : 0.08
    glass.material.color.set(on ? '#3188bd' : '#827eff')
    glass.material.opacity = on ? 0.1 : 0.068
  }
  function setPit(on: boolean) {
    stand.visible = !on
    pit.group.visible = on
  }
  return { group, stack, reflection, select, setPit, pool }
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
  // One eye above the center of each pit, looking straight down.
  const eye = new T.PerspectiveCamera(1, 1, 0.1, 40)
  const eyeHeight = 6,
    margin = 1.06,
    pitGap = 8
  eye.fov = T.MathUtils.radToDeg(2 * Math.atan((1.5 * margin) / eyeHeight))
  eye.up.set(0, 0, -1)
  eye.updateProjectionMatrix()
  const burst = impact(scene, halo)
  const wells = [well(), well(), well()]
  const labels = [...document.querySelectorAll<HTMLElement>('.slice')]
  const shifts = [...document.querySelectorAll<HTMLElement>('.shift')]
  const mobile = matchMedia('(max-width:850px)')
  let angle = -0.49,
    tilt = 0.34,
    spacing = 0,
    scale = 0,
    offset = 0,
    pit = false,
    pitSize = 0
  const pits = [0, 1, 2].map(() => ({ x: 0, y: 0 }))
  let backdrop: T.Texture | null = null
  for (const { group } of wells) scene.add(group)
  const active = blocks(4, false)
  const floating = new T.Group()
  floating.add(active.mesh)
  scene.add(floating)
  // Like Blockout, draw the falling piece as an outline so it hides nothing.
  const wireFill = new T.MeshBasicMaterial({ transparent: true, opacity: 0.13, depthWrite: false })
  const cube = new T.BoxGeometry(0.96, 0.96, 0.96)
  const wires = [0, 1, 2, 3].map(() => {
    const wire = outline(edge, '#ffffff', 2.2)
    wire.add(new T.Mesh(cube, wireFill))
    floating.add(wire)
    return wire
  })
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
  for (const ghost of ghosts) ghost.add(new T.Mesh(cube, ghostFill))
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
    backdrop?.dispose()
    const texture = new T.CanvasTexture(sky(w, h))
    texture.colorSpace = T.SRGBColorSpace
    backdrop = scene.background = texture
    if (pit) layoutPits(w, h)
    else layoutWells(w, h)
    draw(performance.now())
  }
  function layoutWells(w: number, h: number) {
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
  }
  function layoutPits(w: number, h: number) {
    // Use a row when wide. On a phone, a staircase makes each pit much larger
    // while W still runs from left to right.
    const caption = 26
    const row = Math.min((w - 150) / 3.12, h - 2 * caption)
    const stair = Math.min((h - 12) / 3 - caption, w * 0.6)
    pitSize = Math.max(40, row, stair)
    const across = row >= stair
    pits.forEach((p, i) => {
      p.x = w / 2 + (i - 1) * (across ? pitSize * 1.06 : (w - pitSize) / 2 - 8)
      p.y = across ? h / 2 - caption / 2 : 6 + pitSize / 2 + i * (pitSize + caption)
      wells[i].group.position.set((i - 1) * pitGap, 0, 0)
      labels[i].style.left = p.x + 'px'
      labels[i].style.top = p.y + pitSize / 2 + caption / 2 + 'px'
    })
    floating.position.y = 0
  }
  function drawPits() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    for (const { group } of wells) group.visible = false
    const sparking = burst.sparks.visible
    floating.visible = burst.sparks.visible = false
    renderer.render(scene, camera)
    scene.background = null
    dust.visible = false
    floating.visible = true
    burst.sparks.visible = sparking
    renderer.autoClear = false
    renderer.setScissorTest(true)
    pits.forEach((p, i) => {
      const area = [p.x - pitSize / 2, h - p.y - pitSize / 2, pitSize, pitSize] as const
      renderer.setViewport(...area)
      renderer.setScissor(...area)
      renderer.clearDepth()
      eye.position.set((i - 1) * pitGap, 5 + eyeHeight, 0)
      eye.lookAt((i - 1) * pitGap, 0, 0)
      wells[i].group.visible = true
      renderer.render(scene, eye)
      wells[i].group.visible = false
    })
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, w, h)
    renderer.autoClear = true
    for (const { group } of wells) group.visible = true
    dust.visible = true
    scene.background = backdrop
  }
  function rebuild() {
    for (const { stack, reflection } of wells) stack.mesh.count = reflection.mesh.count = 0
    game.board.forEach((kind, i) => {
      if (!kind) return
      const { stack, reflection } = wells[Math.floor(i / 9) % 3]
      const x = i % 3,
        y = Math.floor(i / 27),
        z = Math.floor(i / 3) % 3
      stack.add(x, y, z, kind, pit)
      if (y < 2) reflection.add(x, y, z, kind)
    })
    for (const { stack, reflection } of wells) {
      stack.update()
      reflection.update()
    }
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
    if (result !== 0) rebuild()
    const color = colors[game.kind]
    guideMat.color.set(color)
    ghostFill.color.set(color)
    wireFill.color.set(color)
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
      group.rotation.set(pit ? 0 : tilt, pit ? 0 : angle, 0)
      pool.material.opacity = 0.61 + pulse * 0.39
    }
    floating.rotation.set(pit ? 0 : tilt, pit ? 0 : angle, 0)
    // Counter-rotate the spacing vector so W motion stays screen-horizontal.
    const delta = new T.Vector3(pit ? pitGap : spacing / scale, 0, 0).applyQuaternion(
      floating.quaternion.clone().invert(),
    )
    active.mesh.count = 0
    for (let i = 0; i < 4; i++) {
      const b = to[i],
        a = from[i] ?? b
      const glow = glows[i]
      const shown = !!b && !game.over
      glow.visible = shown && !pit
      wires[i].visible = shown && pit
      if (!shown) continue
      const w = T.MathUtils.lerp(a.w, b.w, t) - 1
      const x = T.MathUtils.lerp(a.x, b.x, t) + delta.x * w
      const y = T.MathUtils.lerp(a.y, b.y, t) + delta.y * w
      const z = T.MathUtils.lerp(a.z, b.z, t) + delta.z * w
      if (!pit) active.add(x, y, z, game.kind)
      glow.position.set(x - 1, y - 4.5, z - 1)
      wires[i].position.copy(glow.position)
      glow.material.opacity = 0.37 + 0.055 * Math.sin(now * 0.003)
    }
    active.update()
    dust.position.y = Math.sin(now * 0.00032) * 0.32
    guideMat.opacity = 0.73 + 0.18 * Math.sin(now * 0.004)
    moving = burst.tick(now) || t < 1 || pulse > 0
    if (pit) drawPits()
    else renderer.render(scene, camera)
  }
  function orbit(dx: number, dy: number) {
    if (pit) return
    angle += dx * 0.009
    tilt = T.MathUtils.clamp(tilt + dy * 0.007, 0.06, 1.48)
    moving = true
  }
  let drag: { x: number; y: number } | null = null
  canvas.onpointerdown = (e) => {
    if (e.pointerType !== 'mouse') return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY }
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    orbit(e.clientX - drag.x, e.clientY - drag.y)
    drag = { x: e.clientX, y: e.clientY }
  }
  canvas.onlostpointercapture = () => {
    drag = null
  }
  new ResizeObserver(layout).observe(canvas)
  layout()
  return {
    sync,
    draw,
    orbit,
    setPit(on: boolean) {
      pit = on
      for (const well of wells) well.setPit(on)
      ghostFill.opacity = on ? 0.3 : 0.1
      burst.cancel()
      rebuild()
      layout()
    },
    // The board direction nearest to a screen direction in the current view.
    toBoard(dx: number, dy: number) {
      const q = pit ? 0 : Math.round(angle / (Math.PI / 2)) * (Math.PI / 2)
      const c = Math.round(Math.cos(q)),
        n = Math.round(Math.sin(q))
      return { x: dx * c - dy * n, z: dx * n + dy * c }
    },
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
