import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { randomUUID } from 'node:crypto'
import { serve } from './http.ts'
import { ok, join } from './campus.ts'
const skill = {
  kind: 'teach',
  title: 'Python',
  category: 'Programming',
  rate: 500,
  level: 'advanced',
  description: 'Bring one small program to trace.',
}
const tomorrow = Math.floor((Date.now() + 330 * 60000) / 86400000) * 86400000 + 86400000 - 330 * 60000
const start = tomorrow + 10 * 3600000
const dow = new Date(start).getUTCDay()
const hours = [{ day: dow, open: 600, close: 840 }]
async function group(t: TestContext) {
  const { request: teacher, client } = await serve(t, { mode: 'demo' })
  const learner = client(),
    third = client()
  const mentor = await join(teacher, 'Anil'),
    student = await join(learner, 'Sana')
  await join(third, 'Nima')
  await ok(teacher, 'hub/listings', skill, 403)
  await ok(teacher, 'hub/become-mentor', {})
  const offer = await ok(teacher, 'hub/listings', skill, 201)
  await ok(teacher, 'hub/hours', { hours })
  const input = { listing: offer.id, start, minutes: 45, objective: 'Trace a loop together' }
  return { teacher, learner, third, mentor, student, offer, input }
}
test('offers, learning goals, recommendations, editing, protected windows and time conflicts', async (t) => {
  const { teacher, learner, third, mentor, offer, input } = await group(t)
  await ok(learner, 'hub/listings', { ...skill, kind: 'learn', rate: 0 }, 201)
  await ok(learner, 'hub/listings', { ...skill, kind: 'learn', rate: 0 }, 409)
  const items = await ok(learner, 'hub/listings')
  assert.equal(items.length, 2)
  assert.ok(!JSON.stringify(items).includes(mentor.email))
  assert.equal((await ok(learner, 'hub/recommendations'))[0].id, offer.id)
  const edit = 'hub/listings/' + offer.id
  await ok(learner, edit, skill, 403)
  await ok(learner, edit, null, 403)
  assert.equal((await ok(teacher, edit, { ...skill, rate: 400 })).rate, 400)
  await ok(teacher, 'hub/hours', { hours: [...hours, ...hours] }, 400)
  await ok(teacher, 'hub/hours', { hours: [{ day: 1, open: 400, close: 200 }] }, 400)
  assert.deepEqual((await ok(teacher, 'hub/hours')).hours, hours)
  const slots = 'hub/slots/' + offer.id + '?minutes=45&date=' + new Date(start).toISOString().slice(0, 10)
  assert.ok((await ok(learner, slots)).includes(start))
  await ok(learner, 'hub/sessions', { ...input, start: start - 3600000 }, 409)
  await ok(teacher, 'hub/sessions', input, 403)
  await ok(learner, 'hub/sessions', { ...input, minutes: 50 }, 400)
  const block = await ok(teacher, 'hub/blocks', { start, end: start + 3600000, label: 'Busy' }, 201)
  await ok(learner, 'hub/blocks/' + block.id, null, 404)
  assert.ok(!(await ok(learner, slots)).includes(start))
  await ok(learner, 'hub/sessions', input, 409)
  await ok(teacher, 'hub/blocks/' + block.id, null)
  const booking = await ok(learner, 'hub/sessions', input, 201)
  assert.equal(booking.fee, 300)
  assert.equal(booking.status, 'pending')
  await ok(third, 'hub/sessions', { ...input, start: start + 1800000 }, 409)
  await ok(teacher, 'hub/blocks', { start, end: start + 3600000, label: 'Busy' }, 409)
  const path = 'hub/sessions/' + booking.id
  await ok(third, path, undefined, 404)
  await ok(learner, path, { status: 'confirmed' }, 403)
  await ok(teacher, path, { status: 'declined' })
  await ok(learner, path, { status: 'cancelled' }, 409)
  const b = await ok(learner, 'hub/sessions', input, 201)
  await ok(learner, 'hub/sessions/' + b.id, { status: 'cancelled' })
  await ok(teacher, edit, null)
  await ok(learner, 'hub/sessions', input, 404)
  assert.equal((await ok(teacher, 'hub/sessions')).length, 2)
})
test('only confirmed participants exchange resources and only the learner can review a finished meeting', async (t) => {
  const { teacher, learner, third, input } = await group(t)
  const s = await ok(learner, 'hub/sessions', input, 201)
  const path = 'hub/sessions/' + s.id
  const upload = path + '/resources?title=Worksheet'
  const file = new Blob(['Try a loop with zero items.'], { type: 'text/plain' })
  const consent = { 'x-consent': 'yes' }
  await ok(learner, path + '/notes', { body: 'Test' }, 409)
  await ok(teacher, path, { status: 'confirmed' })
  await ok(learner, path + '/notes', { body: 'Try this input.' }, 201)
  await ok(teacher, upload, file, 403)
  assert.equal((await third(upload, file, consent)).status, 404)
  assert.equal((await teacher(upload, new Blob(['bad'], { type: 'image/png' }), consent)).status, 415)
  const uploaded = await teacher(upload, file, consent)
  assert.equal(uploaded.status, 201)
  const resource = path + '/resources/' + (await uploaded.json()).id
  assert.equal(Buffer.from((await ok(learner, resource)).data, 'base64').toString(), await file.text())
  await ok(third, resource, undefined, 404)
  await ok(learner, resource, null, 403)
  assert.equal((await ok(learner, path)).resources.length, 1)
  await ok(teacher, resource, null)
  assert.equal((await ok(learner, path)).resources.length, 0)
  assert.equal((await ok(teacher, path)).notes.length, 1)
  await ok(teacher, path, { status: 'completed' }, 409)
  const review = { rating: 5, body: 'Helped me trace a loop.' }
  await ok(learner, path + '/review', review, 409)
  t.mock.timers.enable({ apis: ['Date'], now: start + 3600000 })
  await ok(teacher, path, { status: 'completed' })
  await ok(teacher, path + '/review', review, 403)
  await ok(learner, path + '/review', review, 201)
  await ok(learner, path + '/review', review, 409)
  assert.equal((await ok(learner, 'hub/listings'))[0].rating, 5)
  await ok(learner, 'hub/sessions/' + randomUUID(), undefined, 404)
})
