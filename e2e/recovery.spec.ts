import { test, expect } from '@playwright/test'

test('state and assessment failures are recoverable, and cancellation preserves the draft', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/api/state', (route) => route.fulfill({ status: 503, json: { error: 'unavailable' } }))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('Could not load')
  await page.unroute('**/api/state')
  await page.getByRole('button', { name: 'Retry' }).click()
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.getByRole('link', { name: 'Start lesson' }).click()
  const box = page.getByRole('textbox')
  const send = page.getByRole('button', { name: 'Check explanation' })
  const draft = '<script>alert("unsafe")</script> Works with any array.'
  await box.fill(draft)
  for (const [error, message] of [
    ['rate', 'Too many'],
    ['credentials', 'server API key'],
    ['timeout', 'timed out'],
    ['response', 'invalid response'],
  ]) {
    await page.route('**/api/assess', (r) => r.fulfill({ status: 503, json: { error } }), { times: 1 })
    await send.click()
    await expect(page.getByRole('alert')).toContainText(message)
    await expect(box).toHaveValue(draft)
  }
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(
    '**/api/assess',
    async (r) => {
      await gate
      await r.abort()
    },
    { times: 1 },
  )
  const pending = page.waitForRequest('**/api/assess')
  await send.click()
  await pending
  await page.getByRole('button', { name: 'Cancel' }).click()
  release()
  await expect(send).toBeEnabled()
  await expect(box).toHaveValue(draft)
  await send.click()
  await expect(page.locator('blockquote')).toHaveText(draft)
  await expect(page.locator('blockquote script')).toHaveCount(0)
  await expect(page.getByText('0 / 3', { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('failed uploads preserve editable notes and appending another document keeps previous text', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.getByRole('link', { name: 'Study notes' }).click()
  const source = page.getByRole('textbox', { name: 'Source text' })
  const original = 'Compare the values at each end.'
  await source.fill(original)
  await page.getByRole('checkbox').check()
  const upload = page.locator('input[type=file]')
  await upload.setInputFiles({ name: 'corrupt.txt', mimeType: 'text/plain', buffer: Buffer.from([255, 255]) })
  await expect(page.getByRole('alert')).toContainText('Could not extract')
  await expect(source).toHaveValue(original)
  await upload.setInputFiles({
    name: 'second.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Move the correct pointer.'),
  })
  await expect(source).toHaveValue(original + '\n\nMove the correct pointer.')
})
