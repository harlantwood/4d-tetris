import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err
  })
  page.on('console', (message) => {
    if (message.type() === 'error') throw Error(message.text())
  })
  await page.goto('/')
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
})

test('shift, rotate through W, clear the opening plane and restart', async ({ page }) => {
  const active = page.locator('.slice.current')
  await expect(active).toHaveText('W 0')
  await page.keyboard.press('q')
  await expect(active).toHaveText('W −1')
  await page.keyboard.press('e')
  await page.keyboard.press('z')
  await expect(active).toHaveCount(3)
  await page.keyboard.press('Space')
  await expect(page.locator('#planes')).toHaveText('01')
  await expect(page.locator('#score')).toHaveText('000124')
  await page.keyboard.press('p')
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await page.keyboard.press('q')
  await expect(active).toHaveText('W 0')
  await page.getByText('Resume').click()
  await page.keyboard.press('r')
  await expect(page.locator('#score')).toHaveText('000000')
})

test('mobile controls work without a keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'How to play' }).click()
  await page.getByText('Got it').click()
  await page.getByRole('button', { name: 'Mute', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Unmute' })).toBeVisible()
  await page.locator('footer button[data-action="6"]').click()
  await expect(page.locator('.current')).toHaveText('W +1')
  await page.locator('footer button[data-action="13"]').click()
  await expect(page.locator('#score')).not.toHaveText('000000')
})

test('stacking in the spawn well ends the game and allows a new run', async ({ page }) => {
  for (let i = 0; i < 12 && !(await page.locator('dialog').isVisible()); i++) {
    await page.keyboard.press('Space')
  }
  await expect(page.getByRole('heading', { name: 'Game over' })).toBeVisible()
  await page.getByText('Play again').click()
  await expect(page.locator('#score')).toHaveText('000000')
  await expect(page.locator('.current')).toHaveText('W 0')
})
