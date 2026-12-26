import { test, expect } from './campus-fixture'
import { randomUUID } from 'node:crypto'
test('write a module and read the published course from another browser', async ({ page, browser }) => {
  await page.goto('/signup')
  await page.getByLabel('Display name').fill('Nila')
  await page.getByLabel('Email', { exact: true }).fill(randomUUID() + '@example.test')
  await page.getByLabel('Password', { exact: true }).fill(randomUUID())
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Campus', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Modules', exact: true }).first().click({ timeout: 3000 })
  await page.getByRole('link', { name: 'New module' }).click()
  await page.getByLabel('Module title').fill('How to trace')
  await page.getByLabel('Summary').fill('Review the table')
  await page
    .getByLabel('Lesson text')
    .fill('# First step\n**Test** <script>alert(1)</script>\n# Next example\nTrace an edge case')
  await page.getByLabel('Visibility').selectOption('public')
  await page.getByRole('button', { name: 'Save module' }).click()
  await expect(page.getByRole('heading', { name: 'How to trace' })).toBeVisible()
  await expect(page.locator('main strong')).toHaveText('Test')
  await expect(page.locator('main script')).toHaveCount(0)
  const reader = await browser.newPage({ viewport: { width: 360, height: 800 } })
  try {
    await reader.goto('/courses')
    await reader.getByLabel('Find a course').fill('How to trace')
    await reader.getByRole('link', { name: /How to trace/ }).click()
    await reader.getByRole('button', { name: 'Mark lesson complete' }).click()
    await expect(reader.getByText('1 of 2 complete')).toBeVisible()
    await reader.reload()
    await expect(reader.getByText('1 of 2 complete')).toBeVisible()
    await reader.getByRole('button', { name: 'Next lesson' }).click()
    await expect(reader.getByText('Trace an edge case')).toBeVisible()
    expect(await reader.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
  } finally {
    await reader.close()
  }
})
