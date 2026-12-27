import assert from 'node:assert/strict'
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
