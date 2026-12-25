import { test, expect } from '@playwright/test'

test('two separate guests reason, compare and revoke a real link without leaking histories', async ({
  page,
  browser,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.getByRole('link', { name: 'Peer challenges' }).click()
  await page.getByRole('button', { name: 'Create challenge' }).click()
  await expect(page.getByRole('heading', { name: 'Two pointers' })).toBeVisible()
  const link = await page.getByLabel('Challenge link').inputValue()
  expect(link).toContain('/challenge/')
  await page.getByRole('textbox', { name: 'Your reasoning' }).fill('Sorting makes each elimination safe.')
  await page.getByRole('checkbox').check()
  await page.getByRole('radio', { name: 'Sort in ascending order' }).check()
  await page.getByRole('spinbutton').fill('2')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Both checks passed')).toBeVisible()
  const peer = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    await peer.goto(link)
    await expect(peer.getByRole('textbox', { name: 'Your reasoning' })).toBeVisible()
    await expect(peer.getByText('Sorting makes each elimination safe.')).toHaveCount(0)
    await peer
      .getByRole('textbox', { name: 'Your reasoning' })
      .fill('<script>bad()</script> I think any order works.')
    await peer.getByRole('radio', { name: 'Keep the original order' }).check()
    await peer.getByRole('spinbutton').fill('3')
    await peer.getByRole('checkbox').check()
    await peer.getByRole('button', { name: 'Check answer' }).click()
    await expect(peer.getByText('Sorting makes each elimination safe.')).toBeVisible()
    await expect(peer.getByText('Review the method').first()).toBeVisible()
    await expect(peer.getByText(/<script>bad/)).toBeVisible()
    await page.reload()
    await expect(page.getByText(/any order works/)).toBeVisible()
    await peer.getByRole('button', { name: 'Remove my attempt' }).click()
    await expect(peer.getByRole('textbox', { name: 'Your reasoning' })).toBeVisible()
    await page.reload()
    await expect(page.getByText('Waiting for shared attempts')).toBeVisible()
    await page.getByRole('button', { name: 'Revoke link' }).click()
    await page.getByRole('button', { name: 'Confirm revocation' }).click()
    await peer.reload()
    await expect(peer.getByText('Challenge unavailable')).toBeVisible()
  } finally {
    await peer.close()
  }
})
