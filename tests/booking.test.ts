import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { minute, requestExpired, type Offer } from '../shared/market.ts'
import { ok } from './campus.ts'
import { serve } from './http.ts'

const start = Date.parse('2028-02-29T00:00:00+05:30')

async function booking(t: TestContext) {
  t.mock.timers.enable({ apis: ['Date'], now: start - 1 })
  const { request: mentor, client } = await serve(t, { mode: 'demo', sandbox: true })
  const student = client()
  await ok(mentor, 'hub/sandbox', { role: 'instructor' })
  await ok(student, 'state')
  await ok(student, 'hub/sandbox', { role: 'learner' })
  const offers: Offer[] = await ok(mentor, 'hub/listings')
  const listing = offers.find((s) => s.mine && s.kind === 'teach')!.id
  await ok(mentor, 'hub/hours', { hours: [{ day: 2, open: 0, close: 90 }] })
  const input = { listing, start, minutes: 60, objective: 'Trace a loop' }
  const { id } = await ok(student, 'hub/sessions', input, 201)
  return { mentor, student, input, path: 'hub/sessions/' + id }
}

test('an unaccepted hold expires at its IST start but a confirmed session stays busy until its end', async (t) => {
  const { mentor, student, input, path } = await booking(t)
  const slots = 'hub/slots/' + input.listing + '?date=2028-02-29&minutes=30'
  assert.deepEqual(await ok(student, slots), [start + 60 * minute])
  t.mock.timers.tick(1)
  await ok(mentor, path, { status: 'confirmed' }, 409)
  const next = start + 30 * minute
  assert.deepEqual(await ok(student, slots), [next, start + 60 * minute])
  const replacement = await ok(student, 'hub/sessions', { ...input, start: next, minutes: 45 }, 201)
  const session = 'hub/sessions/' + replacement.id
  await ok(mentor, session, { status: 'confirmed' })
  t.mock.timers.tick(30 * minute)
  assert.deepEqual(await ok(student, slots), [])
  t.mock.timers.tick(45 * minute)
  await ok(student, session, { status: 'completed' }, 403)
  await ok(mentor, session, { status: 'completed' })
})

test('cancellation closes the shared thread and saved file links but keeps the booking record', async (t) => {
  const { mentor, student, path } = await booking(t)
  await ok(mentor, path, { status: 'confirmed' })
  await ok(mentor, path + '/notes', { body: 'A private note.' }, 201)
  const file = new Blob(['Private worksheet'], { type: 'text/plain' })
  const upload = await mentor(path + '/resources?title=Worksheet', file, { 'x-consent': 'yes' })
  assert.equal(upload.status, 201)
  const resource = path + '/resources/' + (await upload.json()).id
  await ok(student, resource)
  await ok(student, path, { status: 'cancelled' })
  await ok(student, resource, undefined, 409)
  const record = await ok(student, path)
  assert.equal(record.status, 'cancelled')
  assert.deepEqual(record.notes, [])
  assert.deepEqual(record.resources, [])
  await ok(mentor, resource, null)
})

test('an expired request remains in history and cannot be acted on or counted as pending', async (t) => {
  const { mentor, student, path } = await booking(t)
  const before = await ok(student, path)
  assert.equal(requestExpired(before), false)
  assert.equal((await ok(mentor, 'hub/overview')).pending, 1)
  t.mock.timers.tick(1)
  assert.equal(requestExpired(before), true)
  assert.equal((await ok(mentor, 'hub/overview')).pending, 0)
  await ok(mentor, path, { status: 'declined' }, 409)
  await ok(student, path, { status: 'cancelled' }, 409)
  assert.deepEqual(await ok(student, path), before)
  assert.equal((await ok(mentor, 'hub/sessions'))[0].id, before.id)
})
