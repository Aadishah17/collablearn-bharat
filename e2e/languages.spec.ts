import { expect, test, type Page } from '@playwright/test'
import { languages, names, tr } from '../shared/course'
import { lesson, sampleClaim } from '../shared/lessons'
import { withClassroom } from './server'

async function fits(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  const overflow = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('button, .pick, a, h1, h2, legend, .side, .tutor'))
      .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 2)
      .map((el) => el.tagName + '.' + el.className + ' ' + el.textContent?.slice(0, 22)),
  )
  expect(overflow).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

const ones = { ta: '௧', te: '౧', bn: '১', gu: '૧', kn: '೧', ml: '൧', pa: '੧', or: '୧' }
for (const l of languages) {
  if (!(l in ones)) continue
  test('localized lesson, demo speech, native check, progress and peer link · ' + l, async ({ page }) => {
    await withClassroom('demo', async (origin) => {
      const t = tr(l)
      const button = (name: string) => page.getByRole('button', { name, exact: true })
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.setViewportSize({ width: 320, height: 748 })
      await page.goto(origin)
      await page.getByRole('radio', { name: names[l], exact: true }).check()
      await expect(page.getByText(t('Learn together.'), { exact: false })).toBeVisible()
      await fits(page)
      await button(t('Start learning')).click()
      await page.getByRole('link', { name: t('Start lesson'), exact: true }).waitFor()
      await fits(page)
      await page.getByRole('link', { name: t('Start lesson'), exact: true }).click()
      await expect(page.getByText(lesson('pair', l).body, { exact: true }).first()).toBeVisible()
      await button(t('Use voice')).click()
      await button(t('Load sample transcript')).click()
      const text = page.getByLabel(t('Your explanation'), { exact: true })
      await expect(text).toHaveValue(sampleClaim('pair', l))
      await text.fill(sampleClaim('pair', l).replace(/[।.]$/, '!'))
      await button(t('Check explanation')).click()
      await expect(page.getByText(t('Misconception'), { exact: true })).toBeVisible()
      await button(t('Run in lab')).click()
      await expect(page.locator('.comparison')).toContainText('1 + 5 = 6')
      await fits(page)
      await button(t('Listen to feedback')).click()
      await button(t('Pause audio')).click()
      await page.getByRole('radio', { name: t('Sort in ascending order') }).check()
      await page.getByLabel(t('Your answer'), { exact: true }).fill(ones[l as keyof typeof ones])
      await button(t('Check answer')).click()
      await expect(page.getByText(t('Mastery confirmed'), { exact: true })).toBeVisible()
      await page.setViewportSize({ width: 1440, height: 900 })
      await fits(page)
      await button(t('Create challenge')).click()
      await expect(page.getByLabel(t('Challenge link'))).toHaveValue(/\/challenge\//)
      await expect(page.getByRole('combobox')).toHaveValue(l)
      await fits(page)
      await page.getByRole('combobox').selectOption('en')
      await expect(page.getByRole('heading', { name: 'Practice challenge' })).toBeVisible()
      await page.goto(origin)
      await expect(page.getByText(t('Binary search'), { exact: true }).first()).toBeVisible()
      expect(errors).toEqual([])
      expect((await page.request.delete(origin + '/api/state', { headers: { 'X-Bharat': '1' } })).ok()).toBe(true)
    })
  })
}
