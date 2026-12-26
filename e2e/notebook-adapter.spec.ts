import { test, expect } from './campus-fixture'
import { withClassroom } from './server'
import { readFileSync } from 'node:fs'
test('controlled Sarvam adapters scan, transcribe, review one edited claim and narrate only with consent', async ({
  page,
}) => {
  const spoken = 'Turmeric makes dal blue'
  const corrected = spoken + '.'
  const evidence = 'Turmeric gives dal a deep yellow colour.'
  const events: string[] = []
  const wav = readFileSync('public/spoken/mr-example.wav')
  await withClassroom(
    async (url, init) => {
      const endpoint = new URL(url).pathname
      events.push(endpoint)
      const payload = typeof init.body === 'string' ? JSON.parse(init.body) : init.body
      if (endpoint.endsWith('/parse')) {
        expect(payload.get('language')).toBe('en-IN')
        expect(payload.get('file').type).toBe('image/png')
        return Response.json({ job_id: 'fixture_1', status: 'pending' })
      }
      if (endpoint.endsWith('/status')) return Response.json({ job_id: 'fixture_1', status: 'completed' })
      if (endpoint.endsWith('/results'))
        return Response.json({
          job_id: 'fixture_1',
          status: 'completed',
          type: 'digitise',
          documents: [
            { status: 'completed', pages: [{ page_num: 1, blocks: [{ reading_order: 1, text: evidence }] }] },
          ],
        })
      if (endpoint.endsWith('/speech-to-text')) {
        expect(payload.get('model')).toBe('saaras:v4')
        expect(payload.get('file').type).toBe('audio/wav')
        return Response.json({ transcript: spoken })
      }
      if (endpoint.endsWith('/text-to-speech')) {
        expect(payload.model).toBe('bulbul:v3')
        expect(payload.text).toBe('The recipe specifies yellow.')
        return Response.json({ audios: [wav.toString('base64')] })
      }
      expect(endpoint).toBe('/v2/chat/completions')
      expect(payload.model).toBe('sarvam-105b')
      expect(JSON.parse(payload.messages[1].content).question).toBe(corrected)
      return Response.json({
        choices: [
          {
            finish_reason: 'stop',
            message: {
              content: JSON.stringify({
                points: [
                  {
                    claim: corrected,
                    verdict: 'conflict',
                    passage: 1,
                    text: 'The recipe specifies yellow.',
                    question: 'What colour does turmeric add?',
                  },
                ],
              }),
            },
          },
        ],
      })
    },
    async (origin) => {
      const b = (name: string) => page.getByRole('button', { name, exact: true })
      await page.goto(origin + '/notebooks')
      await b('New notebook').click()
      await page.getByLabel('Notebook title').fill('Kitchen journal')
      await b('Create notebook').click()
      await b('Add source').first().click()
      const pick = page.getByLabel('Choose a document')
      await pick.setInputFiles('public/sample-page.png')
      await expect(page.getByRole('alert')).toBeVisible()
      expect(events).toHaveLength(0)
      await page.getByLabel('Send a PNG to Sarvam').check()
      await pick.setInputFiles('public/sample-page.png')
      await expect(page.getByLabel('Source text')).toHaveValue(evidence)
      await page.getByLabel('Store this source').check()
      await b('Save source').click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await b('Explain').click()
      await b('Use voice').click()
      const record = page.locator('input[type=file]')
      await expect(record).toBeDisabled()
      await page.getByLabel('Send this audio to Sarvam').check()
      await record.setInputFiles('public/spoken/mr-example.wav')
      await expect(page.getByLabel('Your explanation')).toHaveValue(spoken)
      await page.getByLabel('Your explanation').fill(corrected)
      await expect(b('Check explanation')).toBeDisabled()
      expect(events).toHaveLength(4)
      await page.getByLabel('Send the selected passages').check()
      await b('Check explanation').click()
      await expect(page.getByRole('log')).toContainText('The recipe specifies yellow.')
      await b('Listen').click()
      expect(events).toHaveLength(5)
      await b('Prepare narration').click()
      await expect(page.getByRole('log').locator('audio')).toHaveAttribute('src', /^blob:/)
      expect(events).toEqual([
        '/doc-ai/v1/job/parse',
        '/doc-ai/v1/job/fixture_1/status',
        '/doc-ai/v1/job/fixture_1/results',
        '/speech-to-text',
        '/v2/chat/completions',
        '/text-to-speech',
      ])
      await page.reload()
      await expect(page.getByRole('log')).toContainText(corrected)
      expect(events).toHaveLength(6)
    },
  )
})
