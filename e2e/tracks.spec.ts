import { test, expect } from '@playwright/test'

test('all nine lessons unlock in sequence, survive refresh and keep skill progress separate', async ({ page }) => {
  const tracks = [
    [
      'DSA',
      [
        [1, 1],
        [0, 3],
        [1, 5],
      ],
    ],
    [
      'Python',
      [
        [1, 4],
        [2, 2],
        [0, 6],
      ],
    ],
    [
      'Web development',
      [
        [1, 2],
        [2, 18],
        [0, 5],
      ],
    ],
  ] as const
  await page.goto('/')
  await page.getByRole('button', { name: 'Start learning' }).click()
  const bar = page.getByRole('progressbar')
  for (const [skill, questions] of tracks) {
    if (skill !== 'DSA') {
      await page.getByRole('link', { name: 'Edit plan' }).click()
      await page.getByRole('radio', { name: skill }).check()
      await page.getByRole('button', { name: 'Save plan' }).click()
    }
    await expect(bar).toHaveAttribute('aria-valuenow', '0')
    await page.getByRole('link', { name: 'Start lesson' }).click()
    for (const [i, [choice, value]] of questions.entries()) {
      await page.getByRole('button', { name: 'Use voice' }).click()
      await page.getByRole('button', { name: 'Load sample transcript' }).click()
      await page.getByRole('button', { name: 'Check explanation' }).click()
      await expect(page.getByText('Misconception', { exact: true })).toBeVisible()
      if (skill === 'DSA' && i > 0) {
        await page.getByRole('button', { name: 'Run in lab' }).click()
        if (i === 1) await expect(page.locator('.comparison')).toContainText('It missed A[0] = 9')
        else {
          await expect(page.locator('.array strong')).toHaveText(['2', '1', '3'])
          await expect(page.getByRole('button', { name: 'Step' })).toBeEnabled()
          await page.getByRole('button', { name: 'Step' }).click()
          await expect(page.locator('.array strong')).toHaveText(['1', '2', '3'])
        }
      }
      await page.getByRole('radio').nth(choice).check()
      await page.getByLabel('Your answer', { exact: true }).fill(String(value))
      await page.getByRole('button', { name: 'Check answer' }).click()
      await expect(page.getByText('Mastery confirmed')).toBeVisible()
      await expect(page.getByText(`${i + 1} / 3`, { exact: true }).last()).toBeVisible()
      if (i < 2) await page.getByRole('link', { name: /Next lesson/ }).click()
    }
    await page.getByRole('link', { name: 'Dashboard' }).click()
    await expect(page.getByText('Path complete')).toBeVisible()
    await page.reload()
    await expect(bar).toHaveAttribute('aria-valuenow', '3')
    await expect(page.locator('.activity li')).toHaveCount(3)
  }
})

test('practice follows evidence, respects prerequisites, and can be deleted', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.getByRole('link', { name: 'Start lesson' }).click()
  await page.getByRole('link', { name: 'Binary search' }).click()
  await expect(page.getByText(/Complete Two pointers first/)).toBeVisible()
  await page.getByRole('link', { name: 'Two pointers', exact: true }).first().click()
  await page.getByRole('textbox', { name: 'Your explanation' }).fill('Two pointers work in any array.')
  await page.getByRole('button', { name: 'Check explanation' }).click()
  await page.getByRole('radio').first().check()
  await page.getByLabel('Your answer', { exact: true }).fill('99')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('0 / 3', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Try another check' }).click()
  await page.getByRole('radio', { name: 'Sort in ascending order' }).check()
  await page.getByLabel('Your answer', { exact: true }).fill('2')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Mastery confirmed')).toBeVisible()
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Binary search' })).toBeVisible()
  await page.getByRole('link', { name: 'Edit plan' }).click()
  await page.getByRole('button', { name: 'Delete progress' }).click()
  await page.getByRole('button', { name: 'Delete permanently' }).click()
  await expect(page.getByRole('button', { name: 'Start learning' })).toBeVisible()
})

test('a sortedness explanation gets a movement check, worked solution, and a new milestone', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Current level').selectOption('advanced')
  await page.getByLabel('Study goal').selectOption('interview')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await expect(page.getByText(/Think aloud/)).toBeVisible()
  await page.getByRole('link', { name: 'Start lesson' }).click()
  await page.getByRole('textbox').fill('Move the right pointer if the sum is too low on a sorted array.')
  await page.getByRole('button', { name: 'Check explanation' }).click()
  await expect(page.getByText(/Which pointer moves first/)).toBeVisible()
  await page.getByRole('button', { name: 'Run in lab' }).click()
  await expect(page.locator('.comparison')).toContainText('3 + 6 = 9')
  await page.getByRole('button', { name: 'Restart' }).click()
  await expect(page.locator('.comparison')).toContainText('1 + 6 = 7 < 9 · L → 1')
  await expect(page.getByText(/2 \+ 9 = 11/)).toHaveCount(0)
  await page.getByRole('radio', { name: 'L + 1', exact: true }).check()
  await page.getByLabel('Your answer', { exact: true }).fill('11')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText(/2 \+ 9 = 11/)).toBeVisible()
  await page.getByRole('link', { name: /Next lesson/ }).click()
  await expect(page.getByRole('heading', { name: 'Binary search' })).toBeVisible()
  await page.getByRole('link', { name: 'My roadmap' }).click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
  await expect(page.getByText(/Pointer move ✓/)).toBeVisible()
})

test('custom lab input, pause, restart and deterministic steps', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.getByRole('link', { name: 'Start lesson' }).click()
  await page.getByRole('link', { name: 'Bubble sort' }).click()
  await expect(page.getByRole('heading', { name: 'Bubble sort', exact: true })).toBeVisible()
  await page.getByText('Custom input').click()
  await page.getByLabel('Array', { exact: true }).fill('6,0,2,3')
  await page.getByRole('button', { name: 'Apply' }).click()
  await page.getByRole('button', { name: 'Run' }).click()
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByRole('button', { name: 'Restart' }).click()
  await page.getByRole('button', { name: 'Step' }).click()
  await expect(page.getByText('6 > 2 · Swap this pair')).toBeVisible()
  await page.getByRole('link', { name: 'Binary search' }).click()
  await expect(page.getByRole('heading', { name: 'Binary search', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Step' }).click()
  await expect(page.getByText(/A\[5\] = 21/)).toBeVisible()
})
for (const [skill, lesson] of [
  ['Python', 'range()'],
  ['Web development', 'Semantic HTML'],
]) {
  test(skill + ' has a working interactive example', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('radio', { name: skill }).check()
    await page.getByRole('button', { name: 'Start learning' }).click()
    await page.getByRole('link', { name: 'Start lesson' }).click()
    await expect(page.getByRole('heading', { name: lesson })).toBeVisible()
    const slider = page.getByRole('slider')
    const result = page.locator('output')
    const before = await result.innerText()
    await slider.press('ArrowRight')
    await expect(result).not.toHaveText(before)
  })
}
