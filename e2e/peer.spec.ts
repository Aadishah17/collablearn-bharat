import { test, expect } from '@playwright/test'

test('one link supports two languages while unshared reasoning stays in the current tab', async ({
  page,
  browser,
}) => {
  await page.goto('/')
  await page.getByRole('radio', { name: 'मराठी' }).check()
  await page.getByRole('button', { name: 'शिकायला सुरुवात करा' }).click()
  await page.getByRole('link', { name: 'मित्रांसोबत आव्हाने' }).click()
  await page.getByRole('button', { name: 'आव्हान तयार करा' }).click()
  const url = await page.getByLabel('आव्हानाची लिंक').inputValue()
  const peer = await browser.newPage({ viewport: { width: 320, height: 726 } })
  try {
    await peer.goto(url)
    await peer.getByRole('radio', { name: 'चढत्या क्रमाने मांडा' }).check()
    await peer.getByLabel('तुमचे उत्तर').fill('२')
    const why = 'क्रम से जोड़ियाँ सुरक्षित तरीके से हटती हैं।'
    await peer.getByLabel('तुमचा तर्क').fill(why)
    await peer.getByRole('combobox').selectOption('hi')
    await expect(peer.getByRole('radio', { name: 'बढ़ते क्रम में लगाएँ' })).toBeChecked()
    await expect(peer.getByLabel('आपका उत्तर')).toHaveValue('२')
    await expect(peer.getByLabel('आपका तर्क')).toHaveValue(why)
    await expect(peer.getByRole('checkbox')).not.toBeChecked()
    const sent = peer.waitForRequest('**/attempt')
    await peer.getByRole('button', { name: 'उत्तर जाँचें' }).click()
    expect((await sent).postDataJSON()).toEqual({ choice: 0, value: 2, share: false })
    await expect(peer.getByText('दोनों उत्तर सही')).toBeVisible()
    await expect(peer.getByText(why)).toBeVisible()
    await peer.getByRole('combobox').selectOption('en')
    await expect(peer.getByText('Both checks passed')).toBeVisible()
    await expect(peer.getByText(why)).toBeVisible()
    expect(await peer.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
    await peer.reload()
    await expect(peer.getByText('दोन्ही उत्तरे बरोबर')).toBeVisible()
    await expect(peer.getByText(why)).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'दोन पॉइंटर्स' })).toBeVisible()
    await expect(page.getByText(why)).toHaveCount(0)
  } finally {
    await peer.close()
  }
})

test('two separate guests reason, compare and revoke a real link without leaking histories', async ({
  page,
  browser,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.getByRole('link', { name: 'Peer challenges' }).click()
  await page.getByRole('button', { name: 'Create challenge' }).click()
  await expect(page.getByRole('heading', { name: 'Two pointers' })).toBeVisible()
  const link = await page.getByLabel('Challenge link').inputValue()
  expect(link).toContain('/challenge/')
  await page.getByRole('textbox', { name: 'Your reasoning' }).fill('Sorting makes each elimination safe.')
  await page.getByRole('checkbox').check()
  await page.getByRole('radio', { name: 'Sort in ascending order' }).check()
  await page.getByLabel('Your answer', { exact: true }).fill('2')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Both checks passed')).toBeVisible()
  const peer = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    await peer.goto(link)
    await expect(peer.getByRole('textbox', { name: 'Your reasoning' })).toBeVisible()
    await expect(peer.getByText('Sorting makes each elimination safe.')).toHaveCount(0)
    await peer
      .getByRole('textbox', { name: 'Your reasoning' })
      .fill('<script>bad()</script> I think any order works.')
    await peer.getByRole('radio', { name: 'Keep the original order' }).check()
    await peer.getByLabel('Your answer', { exact: true }).fill('3')
    await peer.getByRole('checkbox').check()
    await peer.getByRole('button', { name: 'Check answer' }).click()
    await expect(peer.getByText('Sorting makes each elimination safe.')).toBeVisible()
    await expect(peer.getByText('Review the method').first()).toBeVisible()
    await expect(peer.getByText(/<script>bad/)).toBeVisible()
    await page.reload()
    await expect(page.getByText(/any order works/)).toBeVisible()
    await peer.getByRole('button', { name: 'Remove my attempt' }).click()
    await expect(peer.getByRole('textbox', { name: 'Your reasoning' })).toBeVisible()
    await page.reload()
    await expect(page.getByText('Waiting for shared attempts')).toBeVisible()
    await page.getByRole('button', { name: 'Revoke link' }).click()
    await page.getByRole('button', { name: 'Confirm revocation' }).click()
    await peer.reload()
    await expect(peer.getByText('Challenge unavailable')).toBeVisible()
  } finally {
    await peer.close()
  }
})
