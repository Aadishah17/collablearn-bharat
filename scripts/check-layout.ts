import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium, expect } from '@playwright/test'
import { checkPage } from '../e2e/checkPage.ts'
import { withClassroom } from '../e2e/server.ts'
import { tr } from '../shared/course.ts'

const matrix: {
  paths: Record<string, string[]>
  widths: number[]
  heights: { small: number; desktop: number }
  dark: number[]
  axeWidths: number[]
  counts: { views: number; sizes: number; axeScans: number }
} = JSON.parse(readFileSync('docs/layout-verification.json', 'utf8'))

const browser = await chromium.launch()
const counts = { views: 0, sizes: 0, axeScans: 0 }
try {
  for (const [role, paths] of Object.entries(matrix.paths)) {
    await withClassroom(
      'demo',
      async (origin) => {
        const context = await browser.newContext({ reducedMotion: 'reduce' })
        const page = await context.newPage()
        const errors: string[] = []
        page.setDefaultTimeout(10000)
        page.on('pageerror', (error) => errors.push(error.message))
        page.on('response', (r) => {
          if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname)
        })
        if (role !== 'guest') {
          await page.goto(origin + '/campus')
          await page.getByRole('button', { name: 'Enter as ' + role }).click()
          await expect(page.getByText(/Anyone using this practice account/)).toBeVisible()
        }
        for (const path of paths) {
          console.log(role, path)
          await page.goto(origin + path)
          await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
          await expect(page.locator('.busy, [aria-busy=true]')).toHaveCount(0)
          await expect(page).toHaveURL(origin + path)
          counts.views++
          const theme = page.getByRole('button', {
            name: tr(path.endsWith('lang=mr') ? 'mr' : 'en')('Dark mode'),
            exact: true,
          })
          for (const width of matrix.widths) {
            await page.setViewportSize({
              width,
              height: width <= 760 ? matrix.heights.small : matrix.heights.desktop,
            })
            const dark = matrix.dark.includes(width)
            if ((await theme.getAttribute('aria-pressed')) !== String(dark)) await theme.click()
            await expect(page.locator('html')).toHaveAttribute('data-theme', dark ? 'dark' : 'light')
            await page.evaluate(async () => {
              await document.fonts.ready
            })
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
            assert.ok(overflow <= 0, 'Page wider than ' + width + 'px by ' + overflow + 'px')
            counts.sizes++
            if (matrix.axeWidths.includes(width)) {
              await checkPage(page)
              counts.axeScans++
            }
          }
          assert.deepEqual(errors, [])
        }
        await context.close()
      },
      true,
    )
  }
  for (const key of ['views', 'sizes', 'axeScans'] as const) assert.equal(counts[key], matrix.counts[key])
  console.log('Passed', counts)
} finally {
  await browser.close()
}
