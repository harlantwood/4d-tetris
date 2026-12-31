import {
  Box,
  CircleHelp,
  Gamepad2,
  Maximize,
  Minimize,
  Pause,
  SquareSquare,
  Volume2,
  VolumeX,
  createElement,
} from 'lucide'
import { colors, layers, loadGame, type Game } from './engine'
import { touch, type Gesture } from './touch'
import { createView } from './view'

const el = (id: string) => document.getElementById(id)!
const panel = document.querySelector('dialog')!
const notice = el('notice')
const actions: Record<string, number> = {
  ArrowLeft: 1,
  ArrowRight: 2,
  ArrowUp: 3,
  ArrowDown: 4,
  KeyQ: 5,
  KeyE: 6,
  KeyW: 7,
  KeyA: 8,
  KeyS: 9,
  KeyD: 10,
  KeyZ: 11,
  KeyX: 12,
  Space: 13,
}

// Fingers move the piece the way they move on the glass. Three-finger gestures
// pair W with the direction of motion: twist for X, up/down for Z, pinch for Y.
function gestureAction(
  fingers: number,
  gesture: Gesture,
  dx: number,
  dy: number,
  board: { x: number; z: number },
) {
  if (fingers === 1) return board.x ? (board.x > 0 ? 2 : 1) : board.z > 0 ? 4 : 3
  if (fingers === 2) {
    if (gesture === 'twist') return dx > 0 ? 9 : 16
    if (gesture === 'pinch') return 0
    return board.x ? (board.x > 0 ? 14 : 7) : board.z > 0 ? 8 : 15
  }
  if (gesture === 'twist') return dx > 0 ? 11 : 18
  if (gesture === 'pinch') return dx > 0 ? 10 : 17
  return dx ? (dx > 0 ? 6 : 5) : dy > 0 ? 12 : 19
}

function preview(game: Game) {
  const ctx = (el('preview') as HTMLCanvasElement).getContext('2d')!
  ctx.clearRect(0, 0, 160, 100)
  const points = []
  for (let i = 0; i < 4; i++) {
    const n = game.preview(game.next, i)
    if (n < 0) break
    const x = (n % 3) - 1,
      y = (Math.floor(n / 3) % 3) - 1,
      z = (Math.floor(n / 9) % 3) - 1,
      w = Math.floor(n / 27) - 1
    points.push({ x: x * 33 - z * 15 + w * 39, y: -y * 32 + x * 5 + z * 10 - w * 22, z })
  }
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y)
  const cx = 80 - (Math.min(...xs) + Math.max(...xs)) / 2,
    cy = 50 - (Math.min(...ys) + Math.max(...ys)) / 2
  for (const p of points.sort((a, b) => a.z - b.z || a.x - b.x)) {
    ctx.save()
    ctx.translate(cx + p.x, cy + p.y)
    ctx.beginPath()
    for (const [x, y] of [
      [-23, -13],
      [-9, -23],
      [23, -18],
      [23, 13],
      [9, 23],
      [-23, 18],
    ])
      ctx.lineTo(x, y)
    ctx.closePath()
    ctx.fillStyle = colors[game.next]
    ctx.shadowColor = ctx.fillStyle
    ctx.shadowBlur = 14
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = '#ffffffaa'
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-23, -13)
    ctx.lineTo(-9, -23)
    ctx.lineTo(23, -18)
    ctx.lineTo(9, -8)
    ctx.fillStyle = '#ffffff55'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(9, -8)
    ctx.lineTo(23, -18)
    ctx.lineTo(23, 13)
    ctx.lineTo(9, 23)
    ctx.fillStyle = '#17063b66'
    ctx.fill()
    ctx.restore()
  }
}

async function start() {
  const game = await loadGame()
  game.reset()
  const view = createView(el('game') as HTMLCanvasElement, game)
  let started = false,
    nextTick = 0,
    lastRender = 0,
    messageTimer = 0
  let audio: AudioContext | undefined
  let muted = localStorage.getItem('muted') === 'true'
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function fx(action: number, result: number) {
    if (muted || !window.AudioContext) return
    audio ??= new AudioContext()
    const ctx = audio,
      t = ctx.currentTime
    const tone = ctx.createOscillator(),
      gain = ctx.createGain()
    const hz =
      result < 0 ? 95 : result > 1 ? 620 : result === 1 ? 184 : action === 5 || action === 6 ? 360 : 260
    tone.frequency.setValueAtTime(hz, t)
    tone.frequency.exponentialRampToValueAtTime(
      result > 1 ? 1200 : result === 1 ? 38 : hz * 1.6,
      t + 0.09,
    )
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.075, t + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.155)
    tone.connect(gain).connect(ctx.destination)
    tone.start(t)
    tone.stop(t + 0.16)
  }
  const gauge = layers.map((color) => {
    const bar = document.createElement('i')
    bar.style.setProperty('--color', color)
    el('gauge').prepend(bar)
    return bar
  })
  function display() {
    for (const [id, value] of [
      ['score', game.score],
      ['planes', game.planes],
      ['level', game.level],
    ] as const)
      el(id).textContent = String(value).padStart(id === 'score' ? 6 : 2, '0')
    preview(game)
    gauge.forEach((bar, y) => {
      const filled = game.board.subarray(y * 27, y * 27 + 27).reduce((n, kind) => n + (kind ? 1 : 0), 0)
      bar.style.setProperty('--fill', String(filled / 27))
    })
  }
  function reset() {
    panel.close()
    game.reset()
    started = false
    notice.textContent = ''
    view.reset()
    view.sync(-1, [])
    describe()
    display()
  }
  const interval = () => Math.max(360, 1650 - (game.level - 1) * 150)
  function resume() {
    panel.close()
    nextTick = performance.now() + interval()
  }
  function dialog(mode: 'help' | 'paused' | 'over') {
    panel.querySelector('h2')!.textContent = {
      help: 'How to play',
      paused: 'Paused',
      over: 'Game over',
    }[mode]
    el('guide').hidden = mode !== 'help'
    el('result').hidden = mode === 'help'
    el('result').textContent =
      'Score ' +
      game.score +
      '  ·  ' +
      game.planes +
      ' planes  ·  Best ' +
      (localStorage.getItem('best') ?? 0)
    el('primary').textContent = mode === 'over' ? 'Play again' : mode === 'help' ? 'Got it' : 'Resume'
    el('primary').onclick = mode === 'over' ? reset : resume
    el('secondary').hidden = mode !== 'paused'
    el('secondary').textContent = 'Restart'
    el('secondary').onclick = reset
    panel.showModal()
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    if (!game.over) resume()
  }
  // Expose the piece as x,y,z,w cells so browser tests can check each gesture.
  function describe() {
    document.body.dataset.piece = game.active.map((p) => [p.x, p.y, p.z, p.w].join()).join(' ')
  }
  function act(action: number) {
    if (panel.open || game.over) return
    const previous = game.active
    const result = game.step(action)
    if (action || result > 0) fx(action, result)
    if (result < 0) return
    if (action) el('hint').classList.remove('intro')
    if (!started || result > 0 || action === 0) nextTick = performance.now() + interval()
    started = true
    view.sync(result, previous)
    describe()
    if (result > 0) {
      display()
      if (game.score > Number(localStorage.getItem('best')))
        localStorage.setItem('best', String(game.score))
      if (result > 1) {
        notice.textContent = result - 1 + ' plane' + (result === 2 ? '' : 's') + ' cleared!'
        clearTimeout(messageTimer)
        messageTimer = window.setTimeout(() => (notice.textContent = ''), 1500)
      }
      if (game.over) dialog('over')
    }
  }
  function updateButtons() {
    const full = !!document.fullscreenElement
    el('expand').replaceChildren(createElement(full ? Minimize : Maximize))
    el('sound').replaceChildren(createElement(muted ? VolumeX : Volume2))
    for (const [id, title] of [
      ['sound', muted ? 'Unmute' : 'Mute'],
      ['expand', full ? 'Exit fullscreen' : 'Fullscreen'],
    ]) {
      el(id).setAttribute('aria-label', title)
      el(id).title = title
    }
  }
  let pit = localStorage.getItem('view') === 'pit',
    buttons = localStorage.getItem('buttons') === 'true'
  function updateLayout() {
    document.body.classList.toggle('pit', pit)
    document.body.classList.toggle('buttons', buttons)
    // The button shows where it leads.
    el('view').replaceChildren(createElement(pit ? Box : SquareSquare), pit ? '3D' : 'Pit')
    const title = pit ? 'Switch to 3D view' : 'Switch to pit view'
    el('view').setAttribute('aria-label', title)
    el('view').title = title + ' (V)'
    el('buttons').setAttribute('aria-pressed', String(buttons))
    view.setPit(pit)
  }
  el('buttons').append(createElement(Gamepad2), 'Keys')
  el('view').onclick = () => {
    pit = !pit
    localStorage.setItem('view', pit ? 'pit' : '3d')
    updateLayout()
  }
  el('buttons').onclick = () => {
    buttons = !buttons
    localStorage.setItem('buttons', String(buttons))
    updateLayout()
  }
  const hints = [
    '',
    '',
    'Swipe to tip · Twist to spin',
    'Swipe ↔ to change wells · Twist, swipe ↕ or pinch to turn through W',
  ]
  touch(el('game') as HTMLCanvasElement, {
    step(fingers, gesture, dx, dy) {
      const action = gestureAction(fingers, gesture, dx, dy, view.toBoard(dx, dy))
      if (action) act(action)
    },
    drop: () => act(13),
    canLook: () => !pit,
    look: view.orbit,
    fingers(count) {
      if (hints[count]) el('hint').textContent = hints[count]
      el('hint').classList.toggle('shown', count > 1)
    },
  })
  updateButtons()
  el('pause').append(createElement(Pause))
  el('help').append(createElement(CircleHelp))
  el('sound').onclick = () => {
    muted = !muted
    localStorage.setItem('muted', String(muted))
    updateButtons()
    fx(1, 0)
  }
  el('pause').onclick = () => dialog('paused')
  el('help').onclick = () => dialog('help')
  el('restart').onclick = reset
  el('expand').hidden = !document.fullscreenEnabled
  el('expand').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  document.onfullscreenchange = updateButtons
  document.onvisibilitychange = () => {
    if (started && document.hidden && !panel.open) dialog('paused')
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-action]')) {
    button.onclick = () => act(Number(button.dataset.action))
  }
  window.onkeydown = (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return
    if (panel.open) {
      if (e.code === 'KeyP' && !e.repeat && !game.over) resume()
      if (e.code === 'KeyR' && !e.repeat) reset()
      return
    }
    const action = actions[e.code]
    if (action) {
      e.preventDefault()
      if (e.repeat && action > 6) return
      act(action)
      for (const button of document.querySelectorAll('[data-action="' + action + '"]'))
        button.classList.add('pressed')
    } else if (!e.repeat) {
      if (e.code === 'KeyP' || e.code === 'Escape') dialog('paused')
      if (e.code === 'KeyR') reset()
      if (e.code === 'KeyV') el('view').click()
      if (e.code === 'KeyF') el('expand').click()
      if (e.key === '?') dialog('help')
    }
  }
  window.onkeyup = (e) => {
    for (const button of document.querySelectorAll('[data-action="' + actions[e.code] + '"]'))
      button.classList.remove('pressed')
  }
  function frame(now: number) {
    if (!panel.open) {
      if (started && now >= nextTick) act(0)
      if (view.moving || (!reduced.matches && now - lastRender >= 1000 / 30)) {
        view.draw(now)
        lastRender = now
      }
    }
    requestAnimationFrame(frame)
  }
  updateLayout()
  view.sync(-1, [])
  describe()
  display()
  document.body.dataset.ready = 'true'
  requestAnimationFrame(frame)
}

start().catch((error) => {
  notice.textContent = 'Could not load Phase 4D. Check WebGL 2 and WebAssembly support.'
  console.error(error)
})
