import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
async function join(page: Page, name: string) {
  await page.goto('/signup')
  await page.getByLabel('Display name').fill(name)
  await page.getByLabel('Email', { exact: true }).fill(randomUUID() + '@example.test')
  await page.getByLabel('Password', { exact: true }).fill(randomUUID())
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Campus', exact: true })).toBeVisible()
}
test('mentor publishes a skill and accepts a request from a second learner on mobile', async ({
  page,
  browser,
}) => {
  const student = await browser.newPage({ viewport: { width: 375, height: 800 } })
  try {
    await join(page, 'Nina')
    await page.goto('/teach')
    await page.getByRole('button', { name: 'Become a mentor' }).click({ timeout: 3000 })
    await page.getByLabel('Skill name').first().fill('Python loops')
    await page.getByLabel('About this skill').first().fill('Trace your first loop together.')
    await page.getByRole('button', { name: 'Publish offer' }).click()
    await expect(page.getByRole('heading', { name: 'Python loops' })).toBeVisible()
    await page.goto('/calendar')
    await page.getByText('Weekly availability', { exact: true }).first().click()
    await page.getByRole('button', { name: 'Use daily hours' }).click()
    await page.getByRole('button', { name: 'Save availability' }).click()
    await expect(page.getByText('Availability saved')).toBeVisible()
    await join(student, 'Rehan')
    await student.goto('/browse-skills')
    await student.getByRole('link', { name: 'Book a session' }).first().click()
    await student.getByRole('button', { name: '10:00', exact: true }).click()
    await student.getByLabel('Session objective').fill('Trace a loop with just one item.')
    await student.getByRole('button', { name: 'Request session' }).click()
    await expect(student.getByText('pending', { exact: true }).first()).toBeVisible()
    await page.goto('/calendar')
    await page.getByRole('button', { name: 'Accept' }).first().click()
    await expect(page.getByText('confirmed', { exact: true }).first()).toBeVisible()
    await student.reload()
    await student.getByLabel('Shared session note').fill('One example is ready.')
    await student.getByRole('button', { name: 'Add note' }).click()
    await expect(student.getByText('One example is ready.')).toBeVisible()
    expect(await student.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
  } finally {
    await student.close()
  }
})
