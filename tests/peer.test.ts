import test from 'node:test'
import assert from 'node:assert/strict'
import { serve } from './http.ts'

test('a challenge reveals the rubric but no profile or other responses before an attempt', async (t) => {
  const { request, client } = await serve(t, { mode: 'demo' })
  const peer = client()
  await peer('state')
  const create = await request('challenges', { conceptId: 'pair' })
  assert.equal(create.status, 201)
  const { id } = await create.json()
  const path = 'challenges/' + id
  const challenge = await (await peer(path)).json()
  assert.equal(challenge.id, id)
  assert.equal(challenge.rubric.length, 3)
  assert.equal(challenge.language, 'mr')
  assert.ok(challenge.problem.input.includes('[9, 2, 7, 8]'))
  assert.equal(challenge.mine, null)
  assert.deepEqual(challenge.others, [])
  assert.equal('history' in challenge, false)
  assert.equal('answer' in challenge.problem, false)
  assert.equal('owner' in challenge, false)
  assert.equal((await peer(path + '/attempt', { choice: 0, value: 2, text: 'missing consent flag' })).status, 400)
  const privateAttempt = { choice: 1, value: 1, text: 'keep my answer private', share: false }
  const author = { choice: 0, value: 2, text: 'Sort once, then compare opposite ends.', share: true }
  assert.equal((await request(path + '/attempt', author)).status, 200)
  assert.deepEqual((await (await peer(path)).json()).others, [])
  const mine = await (await peer(path + '/attempt', privateAttempt)).json()
  assert.equal(mine.mine.passed, false)
  assert.equal(mine.others.length, 1)
  assert.equal(mine.others[0].text, author.text)
  assert.equal(mine.others[0].passed, true)
  assert.equal((await (await request(path)).json()).others.length, 0)
  const publicAttempt = { ...privateAttempt, text: '<img src=x> I removed the last element.', share: true }
  assert.equal((await peer(path + '/attempt', publicAttempt)).status, 200)
  const comparison = await (await request(path)).json()
  assert.equal(comparison.others[0].text, publicAttempt.text)
  assert.equal('guest' in comparison.others[0], false)
  assert.deepEqual((await (await request('state')).json()).history, [])
  await peer(path + '/attempt', null)
  assert.deepEqual((await (await request(path)).json()).others, [])
  await request('state', null)
  assert.equal((await peer(path)).status, 404)
})

test('challenge validation and creator-only revocation', async (t) => {
  const { request, client } = await serve(t, { mode: 'demo' })
  const peer = client()
  await peer('state')
  assert.equal((await request('challenges', { conceptId: 'invalid' })).status, 400)
  assert.equal((await request('challenges', { conceptId: 'css' })).status, 400)
  const { id } = await (await request('challenges', { conceptId: 'pair' })).json()
  const path = 'challenges/' + id
  assert.equal((await peer(path, null)).status, 404)
  assert.equal((await peer(path)).status, 200)
  assert.equal((await request(path, null)).status, 200)
  assert.equal((await peer(path)).status, 404)
})

test('peers can work in different languages on the same graded input without uploading private text', async (t) => {
  const { request, client } = await serve(t, { mode: 'demo' })
  const peer = client()
  await peer('state')
  const { id } = await (await request('challenges', { conceptId: 'pair' })).json()
  const path = 'challenges/' + id
  const send = path + '/attempt'
  const hi = await (await peer(path + '?language=hi')).json()
  assert.equal(hi.language, 'hi')
  assert.equal(hi.problem.options[0], 'बढ़ते क्रम में लगाएँ')
  assert.equal(hi.rubric[0], 'मानों का क्रम')
  assert.match(hi.problem.input, /\[9, 2, 7, 8\]/)
  assert.equal((await peer(path + '?language=de')).status, 400)
  assert.equal((await peer(send, { choice: 0, value: 2, share: true })).status, 400)
  const result = await peer(send, { choice: 0, value: 2, share: false })
  assert.equal(result.status, 200)
  const en = await (await peer(path + '?language=en')).json()
  assert.equal(en.mine.passed, true)
  assert.equal(en.mine.text, null)
  const owner = await (await request(send, { choice: 1, value: 3, text: 'मूळ क्रम', share: true })).json()
  assert.equal(owner.language, 'mr')
  assert.deepEqual(owner.others, [])
  assert.equal((await (await peer(path + '?language=hi')).json()).others[0].text, 'मूळ क्रम')
})
