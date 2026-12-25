import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../server/app.ts'
import { Store } from '../server/store.ts'

test('a guest must explain, then pass an independent check before progress changes', async (t) => {
  const db = new Store(':memory:')
  const server = createApp({ db, mode: 'demo' }).listen(0, '127.0.0.1')
  t.after(() => {
    server.close()
    db.close()
  })
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  let cookie = ''
  const call = async (path: string, data?: unknown) => {
    const res = await fetch('http://127.0.0.1:' + address.port + '/api/' + path, {
      method: data ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', 'X-Bharat': '1', cookie },
      body: JSON.stringify(data),
    })
    cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie
    assert.equal(res.status, 200, path)
    return res.json()
  }
  assert.equal((await call('state')).mode, 'demo')
  await call('profile', { language: 'mr', skill: 'dsa', level: 'beginner', goal: 'basics' })
  const assessment = await call('assess', { conceptId: 'pair', text: 'दोन पॉइंटर्स कोणत्याही array वर चालतात.' })
  assert.equal(assessment.feedback.evidenceStatus, 'incorrect')
  assert.deepEqual((await call('state')).history, [])
  const check = await call('check', { ticket: assessment.ticket, choice: 1, value: 1 })
  assert.equal(check.passed, true)
  assert.equal((await call('state')).history[0].passed, true)
  cookie = ''
  assert.deepEqual((await call('state')).history, [])
})
