import { test, expect } from '@playwright/test'
import { encodeWav } from '../shared/audio'

test('browsers without Web Audio accept validated PCM WAV and reject invalid clips', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'OfflineAudioContext', { value: undefined }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.getByRole('link', { name: 'Start lesson' }).click()
  await page.getByRole('button', { name: 'Use voice' }).click()
  await page.getByRole('checkbox').check()
  await expect(page.getByText(/16 kHz/)).toBeVisible()
  const input = page.locator('input[type=file]')
  await input.setInputFiles({ name: 'invalid.wav', mimeType: 'audio/wav', buffer: Buffer.from('no samples') })
  await expect(page.getByRole('alert')).toContainText('non-silent')
  await input.setInputFiles('public/spoken/mr-example.wav')
  await expect(page.getByRole('textbox')).toHaveValue(/any array/)
})

test('Marathi speech fixture stays editable, playback pauses and replays and peer creation follows a check', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('radio', { name: 'मराठी' }).check()
  await page.getByRole('button', { name: 'शिकायला सुरुवात करा' }).click()
  await page.getByRole('link', { name: 'धडा सुरू करा' }).click()
  await page.getByRole('button', { name: 'आवाज वापरा' }).click()
  const upload = page.locator('input[type=file]')
  await expect(upload).toBeDisabled()
  await page.getByRole('checkbox').check()
  const samples = Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i / 30) * 0.05)
  await upload.setInputFiles({
    name: 'sample.wav',
    mimeType: 'audio/wav',
    buffer: Buffer.from(encodeWav(samples)),
  })
  const text = page.getByRole('textbox', { name: 'तुमचे स्पष्टीकरण' })
  await expect(text).toHaveValue(/कोणत्याही/)
  await expect(page.getByText('गैरसमज', { exact: true })).toHaveCount(0)
  await text.fill('मला वाटते दोन पॉइंटर्स कोणत्याही array वर चालतात.')
  await page.getByRole('button', { name: 'स्पष्टीकरण तपासा' }).click()
  await expect(page.getByText('गैरसमज', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'प्रतिउदाहरण पहा' }).click()
  await expect(page.getByText(/1 \+ 5 = 6/).first()).toBeVisible()
  await page.getByRole('button', { name: 'अभिप्राय ऐका' }).click()
  await page.getByRole('button', { name: 'आवाज थांबवा' }).click()
  await page.getByRole('button', { name: 'पुन्हा ऐका' }).click()
  await expect(page.getByRole('button', { name: 'आवाज थांबवा' })).toBeVisible()
  await page.getByRole('radio', { name: 'चढत्या क्रमाने मांडा' }).check()
  await page.getByLabel('तुमचे उत्तर', { exact: true }).fill('1')
  await page.getByRole('button', { name: 'उत्तर तपासा' }).click()
  await expect(page.getByText('कौशल्य सिद्ध झाले')).toBeVisible()
  await expect(page.getByText('1 / 3', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'आव्हान तयार करा' }).click()
  await expect(page.getByLabel('आव्हानाची लिंक')).toHaveValue(/\/challenge\//)
})

test('media recorder delivers its last WAV-normalized chunk before showing an editable transcript', async ({
  browser,
}) => {
  const context = await browser.newContext({ permissions: ['microphone'] })
  const page = await context.newPage()
  try {
    await page.goto('http://127.0.0.1:4186')
    await page.getByRole('button', { name: 'Start learning' }).click()
    await page.getByRole('link', { name: 'Start lesson' }).click()
    await page.getByRole('button', { name: 'Use voice' }).click()
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Record', exact: true }).click()
    await expect(page.getByText(/0:01/)).toBeVisible()
    const pending = page.waitForResponse('**/api/transcribe**')
    await page.getByRole('button', { name: 'Stop recording' }).click()
    const response = await pending
    expect(response.status()).toBe(200)
    const headers = await response.request().allHeaders()
    expect(headers['content-type']).toBe('audio/wav')
    expect(Number(headers['content-length'])).toBeGreaterThan(8000)
    await expect(page.getByRole('textbox', { name: 'Your explanation' })).toHaveValue(/any array/)
  } finally {
    await context.close()
  }
})

test('speech clips never overlap and recording cannot submit a stale typed answer', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.getByRole('link', { name: 'Start lesson' }).click()
  await page.getByRole('textbox').fill('any array')
  await page.getByRole('button', { name: 'Use voice' }).click()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Record', exact: true }).click()
  await page.getByRole('button', { name: 'Stop recording' }).waitFor()
  await expect(page.getByRole('button', { name: 'Check explanation' })).toBeDisabled()
  await page.getByRole('button', { name: 'Close voice' }).click()
  await expect(page.getByRole('textbox')).toHaveValue('any array')
  await page.getByRole('button', { name: 'Check explanation' }).click()
  await page.getByRole('button', { name: 'Listen to lesson' }).click()
  await expect(page.getByRole('button', { name: 'Pause audio' })).toBeVisible()
  await page.getByRole('button', { name: 'Listen to feedback' }).click()
  await expect(page.getByRole('button', { name: 'Listen to lesson' })).toBeVisible()
  expect(
    await page
      .locator('audio')
      .evaluateAll((players) => players.filter((p) => !(p as HTMLAudioElement).paused).length),
  ).toBe(1)
})

test('demo questions are distinct from assessment and cannot write mastery', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.getByRole('link', { name: 'Start lesson' }).click()
  await page.getByRole('button', { name: 'Ask a question' }).click()
  await page.getByRole('textbox', { name: 'Your question' }).fill('Why must it be sorted?')
  await page.getByRole('button', { name: 'Get a hint' }).click()
  await expect(page.getByText(/The array must be sorted/)).toBeVisible()
  await expect(page.getByText('0 / 3', { exact: true })).toBeVisible()
})

test('mobile notebook keeps the media recorder visible and cancels without uploading', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const clips: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/hub/capture')) clips.push(request.method())
  })
  await page.goto('/notebooks')
  await button('Explore DSA Two pointers').click()
  await button('Use voice').click()
  await page.getByLabel('Allow local audio processing').check()
  await button('Record').click()
  await expect(button('Stop recording')).toBeVisible()
  await expect(button('Studio')).toBeDisabled()
  await expect(button('Sources')).toBeDisabled()
  await expect(button('Share')).toBeDisabled()
  await expect(button('Edit notebook')).toBeDisabled()
  await button('Close voice').click()
  await button('Sources').click()
  await expect(button('Add source')).toBeVisible()
  expect(clips).toEqual([])
})
