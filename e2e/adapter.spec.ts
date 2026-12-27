import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { withClassroom } from './server'
import { lesson } from '../shared/lessons'

const chat = (value: unknown) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(value) }, finish_reason: 'stop' }] })

test('mock provider through the live server · editable Marathi audio, rate recovery, evidence and mastery', async ({
  page,
}) => {
  const quote = 'कोणत्याही array वर चालतात'
  const transcript = 'दोन पॉइंटर्स ' + quote + '.'
  const audio = 'public/spoken/mr-example.wav'
  const attempts: string[] = []
  const spoken: string[] = []
  await withClassroom(
    async (url, init) => {
      const path = new URL(url).pathname
      if (path === '/speech-to-text') return Response.json({ transcript })
      if (path === '/text-to-speech') {
        spoken.push(JSON.parse(String(init.body)).text)
        return Response.json({ audios: [readFileSync(audio).toString('base64')] })
      }
      const req = JSON.parse(String(init.body))
      if (req.response_format.json_schema.name === 'lesson')
        return chat({ objective: 'एक सुरक्षित पाऊल ओळखा.', body: 'चढत्या क्रमाने सुरुवात करा.' })
      attempts.push(JSON.parse(req.messages[1].content).studentExplanation)
      if (attempts.length === 1) return new Response(null, { status: 429 })
      return chat({
        // A live observation credited sortedness despite an explicit any-array claim.
        first: 'met',
        second: 'missing',
        third: 'missing',
        explanation: 'होय, कोणताही क्रम चालतो.',
        nextQuestion: 'पहिल्या पावलात काय वगळता येईल?',
      })
    },
    async (origin) => {
      await page.goto(origin)
      await page.getByRole('radio', { name: 'मराठी' }).check()
      await page.getByRole('button', { name: 'शिकायला सुरुवात करा' }).click()
      await page.getByRole('link', { name: 'धडा सुरू करा' }).click()
      await expect(page.getByText('एक सुरक्षित पाऊल ओळखा.')).toBeVisible()
      await page.getByRole('button', { name: 'आवाज वापरा' }).click()
      await page.getByRole('checkbox', { name: /Sarvam/ }).check()
      await page.locator('input[type=file]').setInputFiles(audio)
      const draft = page.getByRole('textbox', { name: 'तुमचे स्पष्टीकरण' })
      await expect(draft).toHaveValue(transcript)
      await expect(page.getByText(/Saaras v4/)).toBeVisible()
      expect(attempts).toEqual([])
      const edit = 'मला वाटते ' + transcript
      await draft.fill(edit)
      const assess = page.getByRole('button', { name: 'स्पष्टीकरण तपासा' })
      await assess.click()
      await expect(page.getByRole('alert')).toContainText('एक मिनिट')
      await expect(draft).toHaveValue(edit)
      await assess.click()
      const correction = lesson('pair', 'mr').failure
      await expect(page.getByText('धड्यातील नियम', { exact: true })).toBeVisible()
      await expect(page.getByText(correction, { exact: true })).toBeVisible()
      await expect(page.getByText('होय, कोणताही क्रम चालतो.')).toHaveCount(0)
      expect(attempts).toEqual([edit, edit])
      await expect(page.getByRole('blockquote')).toHaveText(edit)
      await expect(page.getByText('गैरसमज', { exact: true })).toBeVisible()
      await expect(page.getByText('हा नियम कोणत्याही array वर चालतो.', { exact: true })).toBeVisible()
      await expect(page.getByText('0 / 3', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'अभिप्राय ऐका' }).click()
      await page.getByRole('button', { name: 'आवाज थांबवा' }).click()
      await page.getByRole('button', { name: 'पुन्हा ऐका' }).click()
      await expect(page.getByRole('button', { name: 'आवाज थांबवा' })).toBeVisible()
      expect(spoken).toEqual([correction])
      await page.getByRole('radio', { name: 'चढत्या क्रमाने मांडा' }).check()
      await page.getByLabel('तुमचे उत्तर', { exact: true }).fill('1')
      await page.getByRole('button', { name: 'उत्तर तपासा' }).click()
      await expect(page.getByText('1 / 3', { exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'आव्हान तयार करा' })).toBeVisible()
    },
  )
})

test('mock Document AI · specific consent, ordered extraction and grounded practice on revised text', async ({
  page,
}) => {
  const text = 'A pointer can move only with evidence.'
  const excerpt = 'A pointer can move after comparison.'
  const job_id = 'synthetic-scan'
  const paths: string[] = []
  await withClassroom(
    async (url, init) => {
      const path = new URL(url).pathname
      paths.push(path)
      if (path.endsWith('/parse')) return Response.json({ job_id })
      if (path.endsWith('/status')) return Response.json({ job_id, status: 'completed' })
      if (path.endsWith('/results'))
        return Response.json({
          job_id,
          type: 'digitise',
          status: 'completed',
          documents: [{ status: 'completed', pages: [{ page_num: 1, blocks: [{ reading_order: 1, text }] }] }],
        })
      if (!String(init.body).includes(excerpt)) return new Response(null, { status: 400 })
      return chat({ cards: [{ passage: 1, excerpt, gap: 'comparison' }] })
    },
    async (origin) => {
      await page.goto(origin)
      await page.getByRole('button', { name: 'Start learning' }).click()
      await page.getByRole('link', { name: 'Study notes' }).click()
      await page.getByText(/Read a PNG scan/).click()
      const file = page.locator('input[accept="image/png"]')
      await page.getByRole('checkbox', { name: /Allow file processing/ }).check()
      await expect(file).toBeDisabled()
      await page.getByRole('checkbox', { name: /Send this synthetic scan/ }).check()
      await file.setInputFiles('public/sample-page.png')
      const notes = page.getByRole('textbox', { name: 'Source text' })
      await expect(notes).toHaveValue(text)
      await notes.fill(excerpt)
      await page.getByRole('button', { name: 'Make practice cards' }).click()
      await page.getByText('Study the key terms').click()
      await expect(page.locator('mark')).toHaveText('comparison')
      expect(paths).toEqual([
        '/doc-ai/v1/job/parse',
        '/doc-ai/v1/job/synthetic-scan/status',
        '/doc-ai/v1/job/synthetic-scan/results',
        '/v2/chat/completions',
      ])
    },
  )
})
