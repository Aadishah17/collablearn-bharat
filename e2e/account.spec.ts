import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
test('a guest joins, edits a profile and returns on a second login without losing the classroom', async ({
  page,
}) => {
  const mail = randomUUID() + '@example.test',
    pass = randomUUID()
  await page.goto('/')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.getByRole('link', { name: 'Explore campus', exact: true }).first().click({ timeout: 3500 })
  await page.getByRole('link', { name: 'Create account', exact: true }).first().click()
  await page.getByLabel('Display name').fill('Ira')
  await page.getByLabel('Email', { exact: true }).fill(mail)
  await page.getByLabel('Password', { exact: true }).fill(pass)
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Campus', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'My profile', exact: true }).first().click()
  await page.getByLabel('Display name').fill('Ira K')
  await page.getByLabel('About me').fill('Learning algorithms')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByRole('status')).toContainText('Profile saved')
  await page.reload()
  await expect(page.getByLabel('Display name')).toHaveValue('Ira K')
  await page.getByRole('link', { name: 'Settings', exact: true }).first().click()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.getByRole('link', { name: 'Sign in', exact: true }).first().click()
  await page.getByLabel('Email', { exact: true }).fill(mail)
  await page.getByLabel('Password', { exact: true }).fill(pass)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Ira K', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Back to classroom', exact: true }).first().click()
  await expect(page.getByRole('link', { name: 'Start lesson' })).toBeVisible()
})
