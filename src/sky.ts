// Bake the sky once per resize. Only the game and the light motes need live GPU work.
export function sky(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  let seed = 891
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
  ctx.fillStyle = '#040614'
  ctx.fillRect(0, 0, width, height)
  function fog(x: number, y: number, w: number, h: number, color: string) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w, h)
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    grad.addColorStop(0, color)
    grad.addColorStop(1, 'transparent')
    ctx.fillStyle = grad
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'lighter'
  fog(width * 0.5, height * 0.45, width * 0.68, height * 0.7, '#0b1130')
  fog(width * 0.5, height * 0.76, width * 0.49, height * 0.43, '#051131')
  // Fractal noise for distant violet dust.
  const mist = document.createElement('canvas')
  const w = (mist.width = Math.ceil(width / 2)),
    h = (mist.height = Math.ceil(height / 2))
  const c = mist.getContext('2d')!
  const pixels = c.createImageData(w, h)
  const noise = Float32Array.from({ length: 65536 }, random)
  function sample(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j
    const u = a * a * (3 - 2 * a),
      v = b * b * (3 - 2 * b)
    const k = (i + j * 256) & 65535
    return (
      (noise[k] * (1 - u) + noise[(k + 1) & 65535] * u) * (1 - v) +
      (noise[(k + 256) & 65535] * (1 - u) + noise[(k + 257) & 65535] * u) * v
    )
  }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = i / w,
        y = j / h
      let n = 0
      for (let f = 1; f <= 32; f *= 2) n += sample(x * 7 * f, y * 5 * f + 7) / f ** 0.8
      const band = y - 0.57 - 0.15 * Math.sin(x * 5 + 0.3) - 0.14 * (n - 1)
      const t =
        Math.max(0, n - 0.58) ** 2 *
        Math.exp(-band * band * 19) *
        Math.max(0, Math.min(1, (0.83 - y) * 9))
      const k = (j * w + i) * 4
      pixels.data.set([22 * t, 10 * t, 55 * t, 255], k)
    }
  c.putImageData(pixels, 0, 0)
  ctx.drawImage(mist, 0, 0, width, height)
  for (let i = 0; i < (width * height) / 560; i++) {
    const x = random() * width,
      y = random() * height * 0.9,
      size = 0.22 + random() ** 6 * 1.1
    ctx.fillStyle = 'rgba(180,198,255,' + (0.13 + random() ** 3 * 0.62) + ')'
    ctx.beginPath()
    ctx.arc(x, y, size, 0, Math.PI * 2)
    ctx.fill()
    if (size > 1.12) fog(x, y, 6, 6, '#606dce65')
  }
  const horizon = height * 0.74
  const floor = ctx.createLinearGradient(0, horizon, 0, height)
  floor.addColorStop(0, '#00000000')
  floor.addColorStop(0.28, '#070920df')
  floor.addColorStop(1, '#040617')
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = floor
  ctx.fillRect(0, horizon, width, height - horizon)
  const lines = ctx.createLinearGradient(0, horizon, 0, height)
  lines.addColorStop(0, '#626cff00')
  lines.addColorStop(0.47, '#646bff32')
  lines.addColorStop(1, '#5e69ff0b')
  ctx.strokeStyle = lines
  ctx.lineWidth = 0.85
  ctx.beginPath()
  for (let i = -38; i <= 38; i++) {
    ctx.moveTo(width * 0.5 + i * height * 0.035, horizon)
    ctx.lineTo(width * 0.5 + i * height * 0.165, height)
  }
  for (let i = 0; i < 10; i++) {
    const y = horizon + height * 0.0028 * i * i
    ctx.moveTo(0, y)
    ctx.lineTo(width, y)
  }
  ctx.stroke()
  return canvas
}
