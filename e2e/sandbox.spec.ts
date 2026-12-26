import { test, expect } from '@playwright/test'
import { withClassroom } from './server'
test('the separate memory sandbox supports local moderation and access controls', async ({ page }) => {
  await withClassroom(
    'demo',
    async (origin) => {
      await page.goto(origin + '/campus')
      await page.getByRole('button', { name: 'Enter as owner' }).click()
      await expect(page.getByRole('heading', { name: 'Practice owner' })).toBeVisible()
      await page.getByRole('link', { name: 'Administration', exact: true }).click()
      await expect(page.getByText('Registered members')).toBeVisible()
      await page.getByRole('link', { name: 'Members', exact: true }).click()
      await page.getByLabel('Find an account').fill('Dev Sen')
      await page.getByRole('button', { name: 'Block member' }).click()
      await page.getByRole('button', { name: 'Confirm' }).click()
      await expect(page.getByRole('button', { name: 'Unblock' })).toBeVisible()
      await page.getByRole('link', { name: 'Platform settings' }).click()
      await page.getByLabel('Platform name').fill('Test campus')
      await page.getByRole('button', { name: 'Save settings' }).click()
      await expect(page.getByText('Settings saved')).toBeVisible()
      await expect(page.getByText('Test campus', { exact: true })).toBeVisible()
      await page.goto(origin + '/status')
      await page.getByRole('button', { name: 'Check demo mode' }).click()
      await expect(page.getByText(/No provider request was made/)).toBeVisible()
    },
    true,
  )
})
