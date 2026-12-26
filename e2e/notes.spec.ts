import { test, expect } from '@playwright/test'
import { withClassroom } from './server'

test('a Marathi source link skips matching text inside another word', async ({ page }) => {
  const excerpt = 'योग्य क्रम'
  const text = 'अयोग्य क्रम, योग्य क्रम'
  const content = JSON.stringify({ cards: [{ passage: 1, excerpt, gap: 'क्रम' }] })
  await withClassroom(
    async () => Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] }),
    async (origin) => {
      await page.goto(origin)
      await page.getByRole('button', { name: 'Start learning' }).click()
      await page.getByRole('link', { name: 'Study notes' }).click()
      const notes = page.getByRole('textbox', { name: 'Source text' })
      await notes.fill(text)
      await page.getByRole('checkbox').check()
      await page.getByRole('button', { name: 'Make practice cards' }).click()
      await expect(page.locator('.recall p')).toHaveText('योग्य _____')
      await page.getByRole('button', { name: 'Passage 1' }).click()
      await expect(notes).toHaveJSProperty('selectionStart', text.lastIndexOf(excerpt))
      await expect(notes).toHaveJSProperty('selectionEnd', text.length)
    },
  )
})

test('upload, revise, practice and revisit an exact passage, with no stale cards after editing', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.getByRole('link', { name: 'Study notes' }).click()
  await page.getByRole('checkbox').check()
  const input = page.locator('input[type=file]')
  await input.setInputFiles({
    name: 'sample.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Binary search halves the interval.'),
  })
  const notes = page.getByRole('textbox', { name: 'Source text' })
  await expect(notes).toHaveValue('Binary search halves the interval.')
  await notes.fill('Binary search halves the remaining interval.')
  await page.getByRole('button', { name: 'Make practice cards' }).click()
  await page.getByText('Study the key terms').click()
  await expect(page.locator('mark')).toHaveText('remaining')
  await page.getByText('Study the key terms').click()
  await page.getByRole('textbox', { name: 'Missing term' }).fill('zzz')
  await page.getByRole('button', { name: 'Check recall' }).click()
  await expect(page.getByRole('blockquote')).toHaveText('Binary search halves the remaining interval.')
  await page.getByRole('button', { name: 'Passage 1' }).click()
  await expect(notes).toBeFocused()
  await notes.fill('A different text should clear the old cards.')
  await expect(page.getByRole('button', { name: 'Check recall' })).toHaveCount(0)
  await input.setInputFiles({ name: 'corrupt.txt', mimeType: 'text/plain', buffer: Buffer.from([255, 0, 56]) })
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(notes).toHaveValue('A different text should clear the old cards.')
})
