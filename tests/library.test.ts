import test from 'node:test'
import assert from 'node:assert/strict'
import { ok, join } from './campus.ts'
import { serve } from './http.ts'
const draft = {
  title: 'Arrays lab',
  summary: 'Read with me',
  category: 'Programming',
  tags: ['search', 'arrays'],
  content: '# Order\nWrite down one property.\n# Boundary\nNow try a counterexample.',
  source: '',
  visibility: 'private',
}
test('only the author changes a module and a share link can be revoked', async (t) => {
  const { request, client } = await serve(t, { mode: 'demo' })
  const peer = client()
  await ok(peer, 'state')
  await ok(request, 'hub/modules', draft, 401)
  const { email } = await join(request)
  for (const source of [
    'http://pretextbook.org/',
    'https://pretextbook.org.forged.test/',
    'https://user:pass@runestone.academy/',
    'javascript:alert(1)',
  ])
    await ok(request, 'hub/modules', { ...draft, source }, 400)
  const made = await ok(request, 'hub/modules', draft, 201)
  assert.equal(made.mine, true)
  const path = 'hub/modules/' + made.id
  assert.equal((await ok(request, 'hub/modules')).length, 1)
  assert.deepEqual(await ok(peer, 'hub/modules'), [])
  await ok(peer, path, undefined, 404)
  await join(peer)
  await ok(peer, path, draft, 403)
  await ok(peer, path, null, 403)
  const link = await ok(request, path, { ...draft, visibility: 'link', revision: 1 })
  assert.equal(link.mine, true)
  assert.equal((await ok(peer, path)).mine, false)
  assert.deepEqual(await ok(peer, 'hub/modules'), [])
  await ok(request, path, { ...draft, revision: 1 }, 409)
  const visible = await ok(request, path, {
    ...draft,
    source: 'https://pretextbook.org/examples/sample-book/html/index.html',
    revision: 2,
    visibility: 'public',
  })
  assert.equal(visible.revision, 3)
  const items = await ok(peer, 'hub/modules')
  assert.equal(items.length, 1)
  assert.equal(JSON.stringify(items).includes(email), false)
  await ok(peer, 'hub/completion', { course: made.id, chapter: 1, complete: true })
  assert.deepEqual((await ok(peer, 'hub/completion'))[made.id], [1])
  await ok(peer, 'hub/completion', { course: made.id, chapter: 2, complete: true }, 400)
  await ok(request, path, { ...draft, revision: 3 })
  await ok(peer, path, undefined, 404)
  assert.deepEqual(await ok(peer, 'hub/completion'), {})
  await ok(request, path, null)
  await ok(request, path, undefined, 404)
})
test('lesson completion validates course and stays separate from mastery', async (t) => {
  const { request } = await serve(t, { mode: 'demo' })
  const mark = { course: 'dsa', chapter: 0, complete: true }
  await ok(request, 'hub/completion', { ...mark, course: 'does-not-exist' }, 400)
  await ok(request, 'hub/completion', { ...mark, chapter: 3 }, 400)
  await ok(request, 'hub/completion', mark)
  await ok(request, 'hub/completion', mark)
  assert.deepEqual(await ok(request, 'hub/completion'), { dsa: [0] })
  assert.deepEqual((await ok(request, 'state')).history, [])
  await ok(request, 'hub/completion', { ...mark, complete: false })
  assert.deepEqual(await ok(request, 'hub/completion'), {})
})
