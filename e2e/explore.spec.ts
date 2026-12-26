import { test, expect } from '@playwright/test'
import { withClassroom } from './server'
test('build a plan from a career track and inspect a practice competition without submission', async ({
  page,
}) => {
  await withClassroom('demo', async (origin) => {
    await page.goto(origin + '/career')
    await page.getByRole('link', { name: /Frontend developer/ }).click({ timeout: 3000 })
    await page.getByRole('link', { name: 'Plan this track' }).click()
    await expect(page.getByLabel('Skill to learn')).toHaveValue('Web development')
    await page.goto(origin + '/competitions')
    await page.getByRole('link', { name: /Find the missing pair/ }).click()
    await expect(page.getByRole('heading', { name: 'Judging' })).toBeVisible()
    await page.getByRole('link', { name: 'Read the lesson' }).click()
    await expect(page.getByRole('heading', { name: 'Two pointers' })).toBeVisible()
  })
})
test('membership is test only and can be ended without entering payment information', async ({ page }) => {
  await withClassroom(
    'demo',
    async (origin) => {
      await page.goto(origin + '/campus')
      await page.getByRole('button', { name: 'Enter as learner' }).click()
      await expect(page.getByRole('heading', { name: 'Dev Sen' })).toBeVisible()
      await page.goto(origin + '/get-premium')
      await page.getByRole('button', { name: 'Annual' }).click({ timeout: 3000 })
      await page.getByRole('link', { name: 'Try practice Pro' }).click()
      await page.getByRole('button', { name: 'Complete practice checkout' }).click()
      await expect(page.getByText('Charged ₹0', { exact: true }).first()).toBeVisible()
      await page.getByRole('link', { name: 'View membership' }).click()
      await page.getByRole('button', { name: 'End practice Pro' }).click()
      await page.getByRole('button', { name: 'Confirm' }).click()
      await expect(page.getByRole('link', { name: 'Try practice Pro' })).toBeVisible()
      await page.goto(origin + '/achievements')
      await expect(page.getByText('Conversation starter')).toBeVisible()
    },
    true,
  )
})
