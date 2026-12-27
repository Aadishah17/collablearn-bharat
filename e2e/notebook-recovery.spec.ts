import { test, expect } from './campus-fixture'
import { lesson } from '../shared/lessons'
import { titles, tr } from '../shared/course'
import { phrase } from '../shared/notebookLabels'
import { label } from '../src/campus/labels'

test('a Marathi notebook keeps its language and question across an error and returns to its Marathi shelf', async ({
  page,
}) => {
  const t = tr('mr')
  const w = (key: string) => phrase('mr', key) ?? label('mr', key)
  const b = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/')
  await b('Start learning').click()
  await page.getByRole('link', { name: 'Notebooks', exact: true }).first().click()
  await page.getByLabel('Learning language').selectOption('mr')
  await b(w('Explore') + ' DSA ' + titles('mr').pair).click()
  await b(lesson('pair', 'mr').ask).click()
  await page.route('**/generate', (r) => r.fulfill({ status: 429, json: { error: 'rate' } }), { times: 1 })
  await b(w('Send question')).click()
  await expect(page.getByRole('alert')).toContainText(t('Too many requests. Wait a minute and try again.'))
  await expect(page.getByLabel(w('Ask your sources'))).toHaveValue(lesson('pair', 'mr').ask)
  await b(w('Send question')).click()
  await expect(page.getByRole('log')).toContainText(lesson('pair', 'mr').body)
  await page.getByRole('link', { name: w('Notebooks'), exact: true }).click()
  await expect(page.getByRole('heading', { name: w('Notebooks'), exact: true })).toBeVisible()
  await expect(page.getByLabel(t('Learning language'))).toHaveValue('mr')
  await page.getByRole('link', { name: t('Classroom'), exact: true }).click()
  await expect(page.getByRole('heading', { name: 'My learning space' })).toBeVisible()
})

test('a Python notebook gives the same demo question for a WAV upload and the sample button', async ({ page }) => {
  await page.goto('/notebooks')
  await page.getByRole('button', { name: /Explore Python/ }).click()
  await expect(page.getByRole('heading', { name: titles('en').range, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Use voice' }).click()
  await page.getByLabel('Allow local audio processing').check()
  await page.locator('input[type=file]').setInputFiles('public/spoken/mr-example.wav')
  const draft = page.getByLabel('Ask your sources')
  await expect(draft).toHaveValue(lesson('range', 'en').ask)
  await draft.fill('')
  await page.getByRole('button', { name: 'Use voice' }).click()
  await page.getByRole('button', { name: 'Load sample transcript' }).click()
  await expect(draft).toHaveValue(lesson('range', 'en').ask)
})
