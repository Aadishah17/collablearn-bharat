import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ok, join, type Client } from './campus.ts'
import { serve } from './http.ts'
import { randomUUID } from 'node:crypto'
async function publish(client: Client, name: string) {
  const person = await join(client, name)
  await ok(client, 'hub/profile', { name, bio: 'Reading algorithms.', listed: true, allowMessages: true })
  return person
}
test('community ownership, replies, reactions, reports, identity boundaries and notifications', async (t) => {
  const { request: a, client } = await serve(t, { mode: 'demo' })
  const b = client(),
    visitor = client()
  await ok(visitor, 'state')
  const author = await publish(a, 'Riya')
  await join(b, 'Nia')
  const post = {
    title: 'When is a loop safe?',
    body: 'Why is this last index excluded?',
    tags: ['python', 'loop'],
    category: 'Programming',
  }
  await ok(visitor, 'hub/posts', post, 401)
  const item = await ok(a, 'hub/posts', post, 201)
  const path = 'hub/posts/' + item.id
  assert.ok(!JSON.stringify(item).includes(author.email))
  assert.equal((await ok(visitor, 'hub/posts')).length, 1)
  await ok(b, path, null, 403)
  await ok(b, path + '/like', { liked: true })
  await ok(b, path + '/like', { liked: true })
  assert.equal((await ok(visitor, path)).likes, 1)
  await ok(b, path + '/like', { liked: false })
  const reply = await ok(b, path + '/replies', { body: 'Look at the exclusive upper bound.' }, 201)
  assert.equal((await ok(a, path)).replies.length, 1)
  const alerts = await ok(a, 'hub/notices')
  assert.ok(alerts.length >= 2)
  await ok(a, 'hub/notices', {})
  assert.ok((await ok(a, 'hub/notices')).every((n: { seen: boolean }) => n.seen))
  await ok(b, path + '/report', { reason: 'Please check the example.' }, 201)
  await ok(b, path + '/report', { reason: 'Again' }, 409)
  await ok(b, path + '/replies/' + reply.id, null)
  assert.equal((await ok(a, path)).replies.length, 0)
  assert.equal((await ok(visitor, 'hub/people')).length, 1)
  await ok(a, path, null)
  await ok(b, path, undefined, 404)
})
test('consent, two-party messaging, signalling permissions, receipts, blocking and erasure', async (t) => {
  const { request: a, client } = await serve(t, { mode: 'demo' })
  const b = client(),
    c = client()
  const alice = await publish(a, 'Ali'),
    bob = await publish(b, 'Bela'),
    other = await join(c, 'Chetan')
  const path = 'hub/messages/' + bob.id,
    back = 'hub/messages/' + alice.id
  await ok(a, 'hub/messages/' + other.id, { body: 'No access' }, 403)
  await ok(a, back, { body: 'Self' }, 403)
  await ok(a, path, { body: 'One small example' }, 201)
  assert.equal((await ok(b, back)).messages.length, 1)
  assert.equal((await ok(c, 'hub/inbox')).length, 0)
  assert.equal((await ok(b, 'hub/inbox'))[0].unread, 1)
  await ok(b, back + '/seen', {})
  assert.ok((await ok(a, path)).messages[0].seen)
  await ok(b, back, { body: 'Here is my trace.' }, 201)
  await ok(b, back + '/seen', {})
  assert.equal((await ok(b, 'hub/inbox'))[0].unread, 0)
  const room = 'hub/rooms/' + (await ok(a, 'hub/rooms', { peer: bob.id }, 201)).id
  const offer = { type: 'offer', sdp: 'v=0\r\ns=Test\r\nt=0 0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\n' }
  await ok(c, room, undefined, 404)
  await ok(c, room, offer, 404)
  await ok(b, room, offer, 403)
  await ok(a, room, { ...offer, sdp: 'bad' }, 400)
  await ok(a, room, offer)
  assert.deepEqual((await ok(b, room)).remote, offer)
  await ok(b, room, { ...offer, type: 'answer' })
  assert.equal((await ok(a, room)).remote.type, 'answer')
  await ok(b, room, null)
  await ok(a, room, undefined, 404)
  const blocked = 'hub/rooms/' + (await ok(a, 'hub/rooms', { peer: bob.id }, 201)).id
  await ok(b, back + '/block', { blocked: true })
  await ok(a, blocked, undefined, 403)
  await ok(a, path, { body: 'Blocked' }, 403)
  await ok(a, 'hub/rooms', { peer: bob.id }, 403)
  assert.equal((await ok(b, back)).blockedByMe, true)
  await ok(b, back + '/block', { blocked: false })
  await ok(a, path, { body: 'OK' }, 201)
  await ok(b, 'hub/delete', { password: bob.password })
  assert.equal((await ok(a, 'hub/inbox')).length, 0)
  await ok(a, 'hub/rooms/' + randomUUID(), undefined, 404)
})
