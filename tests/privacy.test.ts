import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test, type TestContext } from 'node:test'
import { encodeWav } from '../shared/audio.ts'
import { dateIST, dayMs, type Offer } from '../shared/market.ts'
import { join, ok, type Client } from './campus.ts'
import { serve } from './http.ts'

async function pair(t: TestContext) {
  const { request: learner, client } = await serve(t, { sandbox: true, mode: 'demo' })
  const mentor = client()
  await ok(mentor, 'state')
  const student = await ok(learner, 'hub/sandbox', { role: 'learner' })
  const teacher = await ok(mentor, 'hub/sandbox', { role: 'instructor' })
  return { learner, mentor, student, teacher }
}

test('a private booking lets either participant message and join a call only after acceptance', async (t) => {
  const { learner, mentor, student, teacher } = await pair(t)
  await ok(learner, 'hub/profile', { name: 'Pat', bio: '', listed: false, allowMessages: false })
  const listing = (await ok(learner, 'hub/listings')).find((item: Offer) => item.kind === 'teach').id
  const [start] = await ok(learner, 'hub/slots/' + listing + '?minutes=30&date=' + dateIST(Date.now() + dayMs))
  const booking = await ok(
    learner,
    'hub/sessions',
    { listing, start, minutes: 30, objective: 'Study arrays' },
    201,
  )
  const session = 'hub/sessions/' + booking.id
  const toMentor = 'hub/messages/' + teacher.id
  const toLearner = 'hub/messages/' + student.id
  await ok(mentor, toLearner, { body: 'Before acceptance' }, 403)
  await ok(learner, toMentor, { body: 'Before acceptance' }, 403)
  await ok(mentor, session, { status: 'confirmed' })
  const call = await ok(learner, 'hub/rooms', { peer: teacher.id }, 201)
  assert.equal((await ok(mentor, 'hub/rooms/' + call.id)).peer, student.id)
  await ok(mentor, toLearner, { body: 'Try two pointers.' }, 201)
  await ok(learner, toMentor, { body: 'Which direction?' }, 201)
  await ok(learner, session, { status: 'cancelled' })
  await ok(mentor, toLearner, { body: 'After cancellation' }, 403)
  await ok(learner, toMentor, { body: 'After cancellation' }, 403)
  assert.equal((await ok(learner, toMentor)).messages.length, 2)
})

test('an unlisted caller can invite a member before the first message without opening their profile', async (t) => {
  const { learner: caller, mentor: invited, student: from, teacher: to } = await pair(t)
  const profile = { name: 'Pat', bio: '', listed: false, allowMessages: true }
  await ok(caller, 'hub/profile', profile)
  const room = await ok(caller, 'hub/rooms', { peer: to.id }, 201)
  const path = 'hub/rooms/' + room.id
  assert.equal((await ok(invited, path)).peer, from.id)
  await ok(invited, 'hub/people/' + from.id, undefined, 404)
  await ok(invited, 'hub/messages/' + from.id, { body: 'Unsolicited' }, 403)
  await ok(caller, 'hub/profile', { ...profile, allowMessages: false })
  await ok(invited, path, undefined, 403)
})

test('reading during a block clears the inbox badge without sending a receipt, even after unblocking', async (t) => {
  const { learner: sender, mentor: recipient, student: from, teacher: to } = await pair(t)
  const outgoing = 'hub/messages/' + to.id
  const incoming = 'hub/messages/' + from.id
  await ok(sender, outgoing, { body: 'Try the worksheet.' }, 201)
  await ok(recipient, incoming + '/block', { blocked: true })
  const [message] = (await ok(recipient, incoming)).messages
  await ok(recipient, incoming + '/seen', { through: message.seq })
  assert.equal((await ok(recipient, 'hub/inbox'))[0].unread, 0)
  assert.equal((await ok(sender, outgoing)).messages[0].seen, 0)
  await ok(recipient, incoming + '/block', { blocked: false })
  await ok(sender, outgoing, { body: 'Try the next question.' }, 201)
  await ok(recipient, incoming + '/seen', {})
  const [before, after] = (await ok(sender, outgoing)).messages
  assert.equal(before.seen, 0)
  assert.ok(after.seen > 0)
})

test('revoking a session during account verification stops permanent erasure', async (t) => {
  const { request, db } = await serve(t, { mode: 'demo' })
  const { id, email, password } = await join(request)
  const member = db.campus.member.bind(db.campus)
  t.mock.method(
    db.campus,
    'member',
    (owner: string) => {
      const current = member(owner)
      queueMicrotask(() => db.campus.run('DELETE FROM signins WHERE member=?', id))
      return current
    },
    { times: 1 },
  )
  await ok(request, 'hub/delete', { password }, 401)
  await ok(request, 'state')
  await ok(request, 'hub/login', { email, password })
  assert.equal((await ok(request, 'state')).campus.me.id, id)
})

const audio = Buffer.from(encodeWav(new Float32Array(160).fill(0.1))).toString('base64')
const speech = { conceptId: 'pair', text: 'We need sorted data.', delivery: 'media' }
const consent = { 'X-Consent': 'yes' }

for (const action of ['speak', 'assess'] as const) {
  test('signing out while ' + action + ' is pending discards the result', async (t) => {
    const { request, db } = await serve(t, {
      transport: async () => {
        await ok(request, 'hub/logout-all', {})
        if (action === 'speak') return Response.json({ audios: [audio] })
        const content = JSON.stringify({
          first: 'met',
          second: 'missing',
          third: 'missing',
          explanation: 'Explain the next step.',
          nextQuestion: 'Which pointer moves?',
        })
        return Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] })
      },
    })
    await join(request)
    const input = action === 'speak' ? speech : { conceptId: speech.conceptId, text: speech.text }
    const result = await request(action, input, consent)
    assert.equal(result.status, 401)
    assert.deepEqual(await result.json(), { error: 'session' })
    assert.equal(db.campus.one('SELECT count(*) n FROM tickets')?.n, 0)
  })
}

test('account erasure invalidates only that owner’s synthesized audio links', async (t) => {
  const { request, client, base } = await serve(t, { transport: async () => Response.json({ audios: [audio] }) })
  const { password } = await join(request)
  const other = client()
  await ok(other, 'state')
  await ok(other, 'profile', (await ok(request, 'state')).profile)
  async function clip(who: Client) {
    const response = await who('speak', speech, consent)
    assert.equal(response.status, 200)
    return base + 'playback/' + (await response.json()).playback
  }
  const mine = await clip(request)
  const theirs = await clip(other)
  assert.equal((await fetch(mine)).status, 200)
  await ok(request, 'hub/delete', { password })
  assert.equal((await fetch(mine)).status, 404)
  assert.equal((await fetch(theirs)).status, 200)
})

const scanConsent = { 'X-Consent': 'yes', 'X-Scan-Consent': 'yes' }
const sampleAudio = new Blob([encodeWav(new Float32Array(160).fill(0.1))], { type: 'audio/wav' })
const samplePng = new Blob([readFileSync('public/sample-page.png')], { type: 'image/png' })
const chatReply = (content: object) =>
  Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }] })

function docReply(url: string, onDone: () => Promise<unknown>) {
  if (url.endsWith('/parse')) return Response.json({ job_id: 'job-1' })
  if (url.endsWith('/status')) return Response.json({ job_id: 'job-1', status: 'completed' })
  return onDone().then(() =>
    Response.json({
      job_id: 'job-1',
      type: 'digitise',
      status: 'completed',
      documents: [
        {
          status: 'completed',
          partial: false,
          pages: [{ page_num: 1, blocks: [{ reading_order: 0, text: 'Sorted input.' }] }],
        },
      ],
    }),
  )
}

for (const action of [
  'lesson',
  'ask',
  'notes',
  'transcribe',
  'extract',
  'hub/capture',
  'hub/scan',
  'hub/books/listen',
  'hub/plans/listen',
  'hub/mentor',
  'hub/admin/diagnose',
] as const) {
  test('signing out while ' + action + ' is pending discards the result', async (t) => {
    let revoke = false
    const { request, db } = await serve(t, {
      transport: async (url) => {
        if (url.includes('/doc-ai/')) {
          return docReply(url, async () => {
            if (revoke) await ok(request, 'hub/logout-all', {})
          })
        }
        if (revoke) await ok(request, 'hub/logout-all', {})
        if (url.includes('text-to-speech')) return Response.json({ audios: [audio] })
        if (url.includes('speech-to-text')) return Response.json({ transcript: 'Sort the array first.' })
        if (action === 'lesson') return chatReply({ objective: 'Learn order', body: 'Sort the array first.' })
        if (action === 'ask') return chatReply({ answer: 'Sort the array first.' })
        if (action === 'notes')
          return chatReply({
            cards: [{ passage: 1, excerpt: 'A sorted array keeps values ordered.', gap: 'sorted' }],
          })
        if (action === 'hub/mentor')
          return chatReply({ answer: 'Start with sorting.', question: 'What comes first?' })
        if (action === 'hub/admin/diagnose') return chatReply({ ready: true })
        return chatReply({
          points: [{ passage: 1, heading: 'Order', text: 'Sort the array first.', question: 'Why sort?' }],
        })
      },
    })
    const { id } = await join(request)
    let route: string = action
    let body: unknown
    let headers: Record<string, string> = consent
    if (action === 'lesson') body = { conceptId: 'pair' }
    else if (action === 'ask') body = { conceptId: 'pair', text: 'Why must it be sorted?' }
    else if (action === 'notes') body = { text: 'A sorted array keeps values ordered.' }
    else if (action === 'transcribe') {
      route = 'transcribe?conceptId=pair'
      body = sampleAudio
    } else if (action === 'extract') {
      body = samplePng
      headers = scanConsent
    } else if (action === 'hub/capture') {
      route = 'hub/capture?language=mr'
      body = sampleAudio
    } else if (action === 'hub/scan') {
      route = 'hub/scan?language=mr'
      body = samplePng
      headers = scanConsent
    } else if (action === 'hub/books/listen') {
      const book = await ok(request, 'hub/books/sample', { skill: 'dsa', language: 'en' }, 201)
      const detail = await ok(request, 'hub/books/' + book.id)
      const selected = [{ id: detail.sources[0].id, revision: detail.sources[0].revision }]
      const created = await request('hub/books/' + book.id + '/generate', { kind: 'summary', selected }, consent)
      assert.equal(created.status, 201)
      const entry = await created.json()
      route = 'hub/books/' + book.id + '/entries/' + entry.id + '/listen'
      body = { index: 0 }
    } else if (action === 'hub/plans/listen') {
      const { id: planId } = await serveDemoPlan(request, db)
      route = 'hub/plans/' + planId + '/listen'
      body = { index: 0 }
    } else if (action === 'hub/mentor') {
      body = { language: 'en', question: 'What should I study next?' }
    } else if (action === 'hub/admin/diagnose') {
      db.campus.run("UPDATE members SET role='owner' WHERE id=?", id)
      body = {}
    }
    revoke = true
    const result = await request(route, body, headers)
    assert.equal(result.status, 401)
    assert.deepEqual(await result.json(), { error: 'session' })
  })
}

async function serveDemoPlan(
  request: Client,
  db: {
    campus: {
      one: (s: string, ...a: string[]) => unknown
      run: (s: string, ...a: (string | number)[]) => number | bigint
    }
  },
) {
  const row = db.campus.one('SELECT owner FROM members LIMIT 1') as { owner: string }
  const id = '11111111-1111-4111-8111-111111111111'
  db.campus.run(
    'INSERT INTO roadmaps VALUES(?,?,?,?)',
    id,
    row.owner,
    Date.now(),
    JSON.stringify({
      id,
      created: Date.now(),
      topic: 'DSA',
      level: 'beginner',
      language: 'en',
      hours: 4,
      weeks: 6,
      goal: 'Trace two pointers',
      source: 'local',
      notes: '',
      steps: [
        {
          title: 'Two pointers',
          objective: 'Use sorted ends',
          body: 'Sort the array first.',
          practice: 'Explain when to move L.',
          reflection: 'Why sort?',
          pitfall: 'Unsorted arrays miss pairs.',
          evidence: '',
        },
      ],
    }),
  )
  assert.equal((await request('hub/plans/' + id)).status, 200)
  return { id }
}
