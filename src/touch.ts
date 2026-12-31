// Turns raw pointers into puzzle gestures. The finger count picks the kind of
// motion: one finger slides the piece, two turn it in 3D, three work in W.
export type Gesture = 'swipe' | 'twist' | 'pinch'
export type Handlers = {
  // Fires once per step. Signs: right/down, clockwise and spread are positive.
  step(fingers: number, gesture: Gesture, dx: number, dy: number): void
  drop(): void
  canLook(): boolean
  look(dx: number, dy: number): void
  // Fingers now in play. Zero when the last one lifts.
  fingers(count: number): void
}

const slide = 38 // Pixels per cell when dragging one finger.
const swipe = [0, slide, 42, 42]
const again = [0, slide, 100, 80] // Further travel for a repeated step.
const twist = 0.36
const twistAgain = 0.8
const pinch = 0.26 // Natural log of the change in spread.
const settle = 60 // Wait for the remaining fingers before committing.
const hold = 380

type Finger = { x: number; y: number }

export function touch(canvas: HTMLCanvasElement, on: Handlers) {
  const fingers = new Map<number, Finger>()
  let count = 0,
    landed = 0,
    began = 0,
    mode: Gesture | 'look' | null = null,
    done = false,
    stepped = false,
    base = { x: 0, y: 0, spread: 1 },
    turn = 0,
    frame = 0,
    axis: 'x' | 'y' = 'x',
    lastTap = { t: -1000, x: 0, y: 0 }

  function pose() {
    const all = [...fingers.values()]
    const x = all.reduce((sum, p) => sum + p.x, 0) / all.length
    const y = all.reduce((sum, p) => sum + p.y, 0) / all.length
    const spread = all.reduce((sum, p) => sum + Math.hypot(p.x - x, p.y - y), 0) / all.length
    return { x, y, spread: Math.max(spread, 1) }
  }
  function rebase() {
    base = pose()
    turn = 0
  }
  // Best-fit turn around the shared center. Far fingers count most, because the
  // direction of a finger near the center is meaningless.
  function addTurn(id: number, next: Finger) {
    const before = pose()
    const old = new Map(fingers)
    fingers.set(id, next)
    const after = pose()
    let cross = 0,
      dot = 0
    for (const [key, p] of fingers) {
      const q = old.get(key)!
      const ax = q.x - before.x,
        ay = q.y - before.y,
        bx = p.x - after.x,
        by = p.y - after.y
      cross += ax * by - ay * bx
      dot += ax * bx + ay * by
    }
    turn += Math.atan2(cross, dot)
  }
  function slidePiece() {
    for (;;) {
      const p = pose()
      const dx = p.x - base.x,
        dy = p.y - base.y
      const across = Math.abs(dx) >= Math.abs(dy)
      if (Math.max(Math.abs(dx), Math.abs(dy)) < slide) return
      mode = 'swipe'
      stepped = true
      // Forget sideways drift so a long straight drag stays straight.
      if (across) base = { ...base, x: base.x + Math.sign(dx) * slide, y: p.y }
      else base = { ...base, x: p.x, y: base.y + Math.sign(dy) * slide }
      on.step(1, 'swipe', across ? Math.sign(dx) : 0, across ? 0 : Math.sign(dy))
    }
  }
  function recognize() {
    if (mode === 'look') return
    if (count === 1) return slidePiece()
    const p = pose()
    const dx = p.x - base.x,
      dy = p.y - base.y,
      grow = Math.log(p.spread / base.spread)
    if (!mode) {
      const scores: [Gesture, number][] = [
        ['swipe', Math.hypot(dx, dy) / swipe[count]],
        ['twist', Math.abs(turn) / twist],
        ['pinch', Math.abs(grow) / pinch],
      ]
      const [best, score] = scores.reduce((a, b) => (b[1] > a[1] ? b : a))
      if (score < 1) return
      mode = best
      axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
    } else {
      // The recognized motion can continue or reverse, but not change kind.
      const travel = mode === 'swipe' ? Math.abs(axis === 'x' ? dx : dy) / again[count] : 0
      if (mode === 'pinch' || Math.max(travel, mode === 'twist' ? Math.abs(turn) / twistAgain : 0) < 1)
        return
    }
    const sign = Math.sign(mode === 'swipe' ? (axis === 'x' ? dx : dy) : mode === 'twist' ? turn : grow)
    stepped = true
    rebase()
    if (mode === 'swipe') on.step(count, mode, axis === 'x' ? sign : 0, axis === 'y' ? sign : 0)
    else on.step(count, mode, sign, 0)
  }

  // Fingers report one at a time, so half a swipe can look like a twist. Judge
  // the pose once per frame, after every finger has reported.
  function recognizeTogether() {
    frame = 0
    if (!done && fingers.size === count) recognize()
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return
    if (e.isPrimary) {
      fingers.clear()
      count = 0
      done = stepped = false
      mode = null
      began = e.timeStamp
    }
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    // A finger added after a gesture has started belongs to no gesture.
    if (stepped || mode || fingers.size > 3) done = true
    if (done) return
    count = fingers.size
    landed = e.timeStamp
    rebase()
    on.fingers(count)
  })
  canvas.addEventListener('pointermove', (e) => {
    const old = fingers.get(e.pointerId)
    if (!old) return
    const next = { x: e.clientX, y: e.clientY }
    const still = Math.hypot(old.x - base.x, old.y - base.y) < 10
    if (count === 1 && !mode && still && e.timeStamp - began > hold && on.canLook()) mode = 'look'
    addTurn(e.pointerId, next)
    if (done) return
    if (mode === 'look') on.look(next.x - old.x, next.y - old.y)
    else if (e.timeStamp - landed >= settle) {
      if (count === 1) recognize()
      else if (!frame) frame = requestAnimationFrame(recognizeTogether)
    }
  })
  function lift(e: PointerEvent) {
    if (!fingers.has(e.pointerId)) return
    if (e.type === 'pointerup' && !done && mode !== 'look') {
      // A quick flick can finish before the settling time.
      recognize()
      const tap =
        count === 1 &&
        !stepped &&
        e.timeStamp - began < 250 &&
        Math.hypot(e.clientX - base.x, e.clientY - base.y) < 14
      if (
        tap &&
        e.timeStamp - lastTap.t < 330 &&
        Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 45
      ) {
        lastTap.t = -1000
        on.drop()
      } else lastTap = { t: tap ? e.timeStamp : -1000, x: e.clientX, y: e.clientY }
    }
    fingers.delete(e.pointerId)
    done = true
    if (!fingers.size) on.fingers(0)
  }
  canvas.addEventListener('pointerup', lift)
  canvas.addEventListener('pointercancel', lift)
  // Keep mobile Safari from claiming long presses and multi-finger gestures.
  for (const type of ['touchstart', 'touchmove'] as const)
    canvas.addEventListener(type, (e) => e.preventDefault(), { passive: false })
}
