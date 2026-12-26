import { test, expect, type Page } from './campus-fixture'
import { randomUUID } from 'node:crypto'
async function ready(page: Page, name: string) {
  await page.goto('/signup')
  await page.getByLabel('Display name').fill(name)
  await page.getByLabel('Email', { exact: true }).fill(randomUUID() + '@example.test')
  await page.getByLabel('Password', { exact: true }).fill(randomUUID())
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Campus', exact: true })).toBeVisible()
  await page.goto('/profile')
  await page.getByLabel('Show my profile').check()
  await page.getByLabel('Allow direct messages').check()
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByText('Profile saved')).toBeVisible()
}
test('community discussion, notifications, a private reply and two-person video', async ({
  browser,
  page,
  browserName,
}) => {
  const other = await browser.newPage()
  try {
    await ready(page, 'RiyaJ')
    await ready(other, 'AnilJ')
    await page.goto('/community')
    await page.getByRole('button', { name: 'New discussion' }).click({ timeout: 3000 })
    await page.getByLabel('Discussion title').fill('Testing loop limits')
    await page.getByLabel('Discussion text').fill('How should I test the last index?')
    await page.getByRole('button', { name: 'Publish discussion' }).click()
    await expect(page.getByRole('heading', { name: 'Testing loop limits' })).toBeVisible()
    await other.goto(page.url())
    await other.getByRole('button', { name: /Like discussion/ }).click()
    await other.getByLabel('Write a reply').fill('Try the smallest list.')
    await other.getByRole('button', { name: 'Post reply' }).click()
    await expect(page.getByText('Try the smallest list.')).toBeVisible({ timeout: 9500 })
    await page.goto('/notifications')
    await expect(page.getByText(/replied to your discussion/)).toBeVisible()
    await page.goto('/messages')
    await page.getByRole('link', { name: /AnilJ/ }).first().click()
    await page.getByLabel('Private message').fill('Compare our two approaches?')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByRole('log').getByText('Compare our two approaches?')).toBeVisible()
    await other.goto('/messages')
    await other.getByRole('link', { name: /RiyaJ/ }).first().click()
    await expect(other.getByRole('log').getByText('Compare our two approaches?')).toBeVisible()
    if (browserName !== 'chromium') return
    await page.getByRole('link', { name: 'Video call' }).click()
    await page.getByRole('button', { name: 'Create private room' }).click()
    await expect(page.getByRole('button', { name: 'Join with camera and microphone' })).toBeVisible()
    await other.goto(page.url())
    await Promise.all(
      [page, other].map((p) => p.getByRole('button', { name: 'Join with camera and microphone' }).click()),
    )
    await Promise.all(
      [page, other].map((p) => expect(p.getByText('Connected', { exact: true })).toBeVisible({ timeout: 12000 })),
    )
    await expect
      .poll(() =>
        other
          .locator('video')
          .first()
          .evaluate((el) => (el as HTMLVideoElement).videoWidth),
      )
      .toBeGreaterThan(0)
    await other.getByRole('button', { name: 'Mute microphone' }).click()
    await expect(other.getByRole('button', { name: 'Unmute microphone' })).toBeVisible()
    await page.getByRole('button', { name: 'Leave room' }).click()
    await expect(other.getByText('Call ended')).toBeVisible({ timeout: 10000 })
  } finally {
    await other.close()
  }
})
