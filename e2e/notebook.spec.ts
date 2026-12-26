import { test, expect, type Page } from './campus-fixture'
import { AxeBuilder } from '@axe-core/playwright'
import { withClassroom } from './server'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function start(p: Page) {
  await p.goto('/')
  await p.getByRole('link', { name: 'Open notebooks', exact: true }).first().click({ timeout: 4000 })
  await button(p, 'New notebook').click()
  await p.getByLabel('Notebook title').fill('Field notes')
  await button(p, 'Create notebook').click()
  await expect(p.getByRole('heading', { name: 'Field notes', exact: true })).toBeVisible()
}
async function source(page: Page, title: string, text: string) {
  await button(page, 'Add source').first().click()
  await page.getByLabel('Source title').fill(title)
  await page.getByLabel('Source text').fill(text)
  await page.getByLabel('Store this source').check()
  await button(page, 'Save source').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'Include ' + title })).toBeChecked()
}
async function ask(page: Page, text: string) {
  await page.getByLabel('Ask your sources').fill(text)
  await button(page, 'Send question').click()
  await expect(page.getByLabel('Ask your sources')).toHaveValue('')
}
async function accessible(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a instanceof CSSTransition)
        .map((a) => a.finished),
    )
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
    .analyze()
  expect(result.violations.map((x) => [x.id, x.nodes[0].target, x.nodes[0].failureSummary])).toEqual([])
}
test('a notebook isolates selected sources, opens exact citations and shares only the requested text', async ({
  page,
  browser,
}) => {
  await start(page)
  await source(page, 'Spices', 'Turmeric gives dal a deep yellow colour. Rinse the lentils first.')
  await source(page, 'Plant', 'Turmeric grows from a rhizome. Plant it in moist soil.')
  await source(page, 'Private', 'Turmeric is a private surprise today.')
  await page.getByLabel('Include Private').uncheck()
  await ask(page, 'What colour does turmeric give dal?')
  await expect(page.getByRole('log')).toContainText('deep yellow colour')
  await expect(page.getByRole('log')).not.toContainText('private surprise')
  await button(page, 'Source 1 · Spices').first().click()
  await expect(page.getByRole('dialog').locator('mark')).toHaveText('Turmeric gives dal a deep yellow colour.')
  await page.keyboard.press('Escape')
  await button(page, 'Save to notes').first().click()
  await expect(page.getByText('Note saved', { exact: true })).toBeVisible()
  await ask(page, 'Who founded Rome?')
  await expect(page.getByRole('log')).toContainText('enough evidence')
  await button(page, 'Share').click()
  await page.getByLabel('Anyone with this link').check()
  await button(page, 'Create reading link').click()
  const url = await page.getByLabel('Reading link').inputValue()
  const other = await browser.newPage()
  try {
    await other.goto(url)
    await expect(other.getByText(/Turmeric grows/)).toBeVisible()
    await expect(other.locator('body')).not.toContainText('private surprise')
    await expect(other.locator('body')).not.toContainText('Rome')
    await button(other, 'Save a private copy').click()
    await expect(other.getByLabel('Include Plant')).toBeChecked()
    await button(page, 'Revoke link').click()
    await expect(page.getByLabel('Reading link')).toHaveCount(0)
    await other.goto(url)
    await expect(other.getByRole('alert')).toBeVisible()
  } finally {
    await other.close()
  }
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.getByRole('log')).toContainText('deep yellow colour')
  await button(page, 'Notes').click()
  await expect(page.getByText(/deep yellow colour/).last()).toBeVisible()
})
test('studio builds practice from source text, checks an attempt and reopens the saved artifact', async ({
  page,
}) => {
  await page.goto('/notebooks')
  await button(page, 'Explore DSA Two pointers').click()
  await expect(page.getByRole('heading', { name: 'Two pointers', exact: true })).toBeVisible()
  await accessible(page)
  for (const name of [
    'Summary',
    'Study guide',
    'FAQ',
    'Slide deck',
    'Mind map',
    'Data table',
    'Visual brief',
    'Flashcards',
    'Audio overview',
    'Quiz',
  ]) {
    await button(page, name).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    if (name === 'Flashcards') {
      await button(page, 'Flip card').click()
      await button(page, 'Next card').click()
    }
    if (name === 'Slide deck') {
      await button(page, 'Next slide').click()
    }
    if (name === 'Audio overview') {
      await button(page, 'Prepare narration').click()
      await expect(dialog.locator('audio')).toHaveAttribute('src', /en-pair-body/)
    }
    if (name === 'Quiz') {
      await page.getByLabel('Missing term').fill('wrong')
      await button(page, 'Check recall').click()
      await expect(dialog.getByText('Review the source')).toBeVisible()
      await button(page, 'Next question').click()
      await expect(page.getByLabel('Missing term')).toHaveValue('')
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  }
  await page.reload()
  await button(page, 'Open Quiz').first().click()
  await expect(page.getByRole('dialog').getByText('Review the source')).toBeVisible()
})
test('text extraction errors preserve drafts. A readable PDF can become a cited source', async ({
  page,
  browserName,
}) => {
  await start(page)
  await button(page, 'Add source').first().click()
  await page.getByLabel('Source text').fill('Keep this draft.')
  const picker = page.getByLabel('Choose a document')
  await picker.setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from([0, 1, 255]) })
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByLabel('Source text')).toHaveValue('Keep this draft.')
  await picker.setInputFiles({
    name: 'chapter.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('Ordered data can be searched with two pointers.'),
  })
  await expect(page.getByLabel('Source text')).toHaveValue(/Ordered data/)
  if (browserName !== 'chromium') return
  const doc = await page.context().newPage()
  await doc.setContent('<p>Compare evidence in the original guide.</p>')
  const buffer = await doc.pdf()
  await doc.close()
  await picker.setInputFiles({ name: 'guide.pdf', mimeType: 'application/pdf', buffer })
  await expect(page.getByLabel('Source text')).toHaveValue(/Compare evidence in the original guide/, {
    timeout: 10000,
  })
  await page.getByLabel('Store this source').check()
  await button(page, 'Save source').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await ask(page, 'What evidence do we compare?')
  await expect(page.getByRole('log')).toContainText('Compare evidence in the original guide.')
})
test('phone notebook supports source, discussion, study and dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 760 })
  await page.goto('/notebooks')
  await button(page, 'Explore DSA Two pointers').waitFor()
  await accessible(page)
  await button(page, 'Explore DSA Two pointers').click()
  await page.getByLabel('Ask your sources').waitFor()
  await button(page, 'Dark mode').click()
  await accessible(page)
  await button(page, 'Sources').click()
  await expect(button(page, 'Add source')).toBeVisible()
  await button(page, 'Studio').click()
  await button(page, 'Quiz').first().click()
  await expect(page.getByLabel('Missing term')).toBeVisible()
  await accessible(page)
})
test('controlled live notebook requests consent and sends no disabled source to Sarvam', async ({ page }) => {
  let calls = 0
  await withClassroom(
    async (_url, init) => {
      const data = JSON.parse(String(init.body))
      if (JSON.stringify(data).includes('excluded detail')) return new Response(null, { status: 400 })
      calls++
      return Response.json({
        choices: [
          {
            finish_reason: 'stop',
            message: {
              content: JSON.stringify({
                points: [
                  {
                    heading: 'Colour',
                    text: 'Turmeric adds yellow colour.',
                    question: 'Which ingredient is yellow?',
                    passage: 1,
                  },
                ],
              }),
            },
          },
        ],
      })
    },
    async (origin) => {
      await page.goto(origin + '/notebooks')
      await button(page, 'New notebook').click()
      await page.getByLabel('Notebook title').fill('Live test')
      await button(page, 'Create notebook').click()
      await source(page, 'Recipe', 'Turmeric gives a yellow colour.')
      await source(page, 'Other', 'Here is an excluded detail.')
      await page.getByLabel('Include Other').uncheck()
      expect(calls).toBe(0)
      await page.getByLabel('Send selected passages').check()
      await ask(page, 'Which spice adds yellow?')
      await expect(page.getByRole('log')).toContainText('Turmeric adds yellow colour.')
      expect(calls).toBe(1)
    },
  )
})
