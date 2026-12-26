import { test, expect, type Page } from './campus-fixture'
import { languages, tr, names, titles } from '../shared/course'
import { lesson } from '../shared/lessons'
import { phrase } from '../shared/notebookLabels'
import { label } from '../src/campus/labels'
async function fits(page: Page) {
  const clipped = await page.evaluate(async () => {
    await document.fonts.ready
    const failures = Array.from(
      document.querySelectorAll<HTMLElement>(
        'button, a, label, input[type=checkbox], h1,h2,h3,.nb-pane,.nb-sheet,.nb-layout',
      ),
    )
      .filter(
        (el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 3 && !el.matches('.sr-only,.nb-left h1'),
      )
      .map((el) => el.tagName + ' ' + el.className + ' ' + el.textContent?.slice(0, 25))
    return [document.documentElement.scrollWidth - innerWidth, ...failures]
  })
  expect(clipped).toEqual([0])
}
for (const language of languages) {
  test('notebook prompts, citation, quiz, language and mobile layout · ' + language, async ({ page }) => {
    const w = (k: string) => phrase(language, k) ?? label(language, k)
    const t = tr(language)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const unit = lesson('pair', language)
    await page.setViewportSize({ width: 320, height: 740 })
    await page.goto('/')
    await page.getByRole('radio', { name: names[language], exact: true }).check()
    await page.getByRole('link', { name: w('Open notebooks'), exact: true }).click()
    await expect(page.getByRole('heading', { name: w('Notebooks'), exact: true })).toBeVisible()
    await fits(page)
    await button(w('Explore') + ' DSA ' + titles(language).pair).click()
    await button(unit.ask).click()
    await expect(page.getByLabel(w('Ask your sources'))).toHaveValue(unit.ask)
    await button(w('Send question')).click()
    await expect(page.getByRole('log')).toContainText(unit.body)
    await button(w('Source') + ' 1 · ' + titles(language).pair)
      .first()
      .click()
    await expect(page.getByRole('dialog').locator('mark')).toHaveText(unit.body)
    await fits(page)
    if (language !== 'en') {
      expect(w('Close')).not.toBe('Close')
      expect(w('Confirm')).not.toBe('Confirm')
    }
    await expect(button(w('Close'))).toBeVisible()
    await button(w('Close')).click()
    await button(w('Listen')).first().click()
    await expect(button(w('Prepare narration')).first()).toBeVisible()
    await fits(page)
    await button(w('Studio')).first().click()
    await button(w('Quiz')).first().click()
    await expect(page.getByLabel(t('Missing term'))).toBeVisible()
    await fits(page)
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 1280, height: 830 })
    await fits(page)
    await button(w('Edit notebook')).click()
    await button(w('Delete notebook')).click()
    await expect(button(w('Confirm'))).toBeVisible()
    await expect(button(w('Confirm'))).toHaveText(w('Confirm'))
    await button(t('Cancel')).click()
    await button(w('Close')).click()
    await expect(page.getByRole('log')).toContainText(unit.body)
  })
}
