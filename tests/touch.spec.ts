import { expect, test, type Page } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err
  })
  await page.goto('/')
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
})

type Point = { x: number; y: number }

// Play real touches through the browser. `at` places the fingers at time 0..1.
async function gesture(page: Page, at: (t: number) => Point[]) {
  const cdp = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((p, id) => ({ ...p, id })),
    })
  const first = at(0)
  for (let i = 1; i <= first.length; i++) await send('touchStart', first.slice(0, i))
  await page.waitForTimeout(80)
  for (let i = 1; i <= 10; i++) await send('touchMove', at(i / 10))
  await send('touchEnd', [])
  await cdp.detach()
}

const center = { x: 195, y: 430 }
const ring = (count: number, turn: number, radius = 70, dx = 0, dy = 0) =>
  Array.from({ length: count }, (_, i) => {
    const a = turn + (i * 2 * Math.PI) / count
    return { x: center.x + dx + radius * Math.cos(a), y: center.y + dy + radius * Math.sin(a) }
  })
const doubleTap = async (page: Page) => {
  await page.touchscreen.tap(center.x, center.y)
  await page.touchscreen.tap(center.x, center.y)
}

test('three-finger swipes change wells in both directions', async ({ page }) => {
  const current = page.locator('.slice.current')
  await gesture(page, (t) => ring(3, 0, 60, 60 * t))
  await expect(current).toHaveText('W +1')
  await gesture(page, (t) => ring(3, 0, 60, -60 * t))
  await expect(current).toHaveText('W 0')
})

test('swipes with three fingers in a row are not mistaken for twists', async ({ page }) => {
  const current = page.locator('.slice.current')
  const row = (dx: number, dy: number) =>
    [-65, 0, 65].map((x) => ({ x: center.x + x + dx, y: center.y + dy }))
  await gesture(page, (t) => row(60 * t, 0))
  await expect(current).toHaveText('W +1')
  await gesture(page, (t) => row(-60 * t, 0))
  await expect(current).toHaveText('W 0')
  // The opening piece is flat in Z, so a ZW turn leaves it in one well.
  await gesture(page, (t) => row(0, 60 * t))
  await expect(current).toHaveText('W 0')
})

for (const [name, at] of [
  ['clockwise twist', (t: number) => ring(3, 0.6 * t)],
  ['counterclockwise twist', (t: number) => ring(3, -0.6 * t)],
] as const)
  test('three-finger ' + name + ' and a double tap clear the opening plane', async ({ page }) => {
    await gesture(page, at)
    await expect(page.locator('.slice.current')).toHaveCount(3)
    await doubleTap(page)
    await expect(page.locator('#planes')).toHaveText('01')
  })

test('three-finger pinch turns height into W and spreading undoes it', async ({ page }) => {
  const current = page.locator('.slice.current')
  await gesture(page, (t) => ring(3, 0, 110 - 35 * t))
  await expect(current).toHaveCount(2)
  await gesture(page, (t) => ring(3, 0, 75 + 35 * t))
  await expect(current).toHaveCount(1)
})

test('one and two fingers move and turn without changing wells or dropping', async ({ page }) => {
  await page.getByRole('button', { name: 'Switch to pit view' }).tap()
  // Heights are relative to the first cube because gravity runs during the test.
  const shot = () =>
    page.evaluate(() => {
      const cells = document.body.dataset.piece!.split(' ').map((p) => p.split(',').map(Number))
      return cells.map(([x, y, z, w]) => [x, y - cells[0][1], z, w].join()).join(' ')
    })
  const start = await shot()
  // Turn a quarter clockwise around the vertical axis, then back again.
  await gesture(page, (t) => ring(2, 0.6 * t))
  expect(await shot()).toBe('1,0,1,1 1,0,0,1 1,0,2,1 1,1,1,1')
  await gesture(page, (t) => ring(2, -0.6 * t))
  expect(await shot()).toBe(start)
  // The top of the piece rolls the way the fingers swipe.
  await gesture(page, (t) => ring(2, 0, 60, 60 * t))
  expect(await shot()).toBe('1,0,1,1 1,1,1,1 1,-1,1,1 2,0,1,1')
  await gesture(page, (t) => ring(2, 0, 60, -60 * t))
  expect(await shot()).toBe(start)
  await gesture(page, (t) => [{ x: center.x, y: center.y + 50 * t }])
  expect(await shot()).toBe('1,0,2,1 0,0,2,1 2,0,2,1 1,1,2,1')
  await expect(page.locator('.slice.current')).toHaveText('W 0')
  await expect(page.locator('#score')).toHaveText('000000')
})

test('the pit view and on-screen keys persist across visits', async ({ page }) => {
  const keys = page.locator('footer')
  await expect(keys).toBeHidden()
  await page.getByRole('button', { name: 'On-screen keys' }).tap()
  await page.getByRole('button', { name: 'Switch to pit view' }).tap()
  await page.reload()
  await expect(keys).toBeVisible()
  await expect(page.getByRole('button', { name: 'Switch to 3D view' })).toBeVisible()
  await expect(page.locator('#gauge i')).toHaveCount(10)
})
