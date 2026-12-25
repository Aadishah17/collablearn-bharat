import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { get } from 'node:http'
import { createApp } from '../server/app.ts'
import { Store } from '../server/store.ts'
import { serve } from './http.ts'

test('loopback rejects unexpected hosts and cross-site origins before creating a guest', async (t) => {
  const { base, db } = await serve(t, { mode: 'demo' })
  const req = get(base + 'state', {
    headers: { Host: 'elsewhere.example', Origin: 'http://elsewhere.example', 'X-Bharat': '1' },
  })
  const [res] = await once(req, 'response')
  assert.equal(res.statusCode, 403)
  assert.equal(res.headers['set-cookie'], undefined)
  res.resume()
  assert.equal(db.database.prepare('SELECT COUNT(*) AS n FROM guests').get()?.n, 1)
})

test('configured deployment origin must match and uses secure, private, expiring sessions', async (t) => {
  const origin = 'https://school.example'
  const db = new Store(':memory:')
  const server = createApp({ db, mode: 'demo', origin }).listen(0, '127.0.0.1')
  t.after(() => {
    server.closeAllConnections()
    server.close()
    db.close()
  })
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const url = 'http://127.0.0.1:' + address.port + '/api/state'
  const call = (host: string, from: string) =>
    new Promise<{ status: number; cookie: string }>((resolve) => {
      get(url, { headers: { Host: host, Origin: from, 'X-Bharat': '1' } }, (res) => {
        res.resume()
        resolve({ status: res.statusCode!, cookie: res.headers['set-cookie']?.[0] ?? '' })
      })
    })
  assert.equal((await call('school.example', 'https://wrong.example')).status, 403)
  assert.equal((await call('wrong.example', origin)).status, 403)
  const session = await call('school.example', origin)
  assert.equal(session.status, 200)
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Max-Age=2592000'])
    assert.ok(session.cookie.includes(flag))
  const row = db.database.prepare('SELECT id,expires FROM guests').get()!
  assert.ok(!session.cookie.includes(String(row.id)))
  assert.ok(Number(row.expires) > Date.now())
})

test('expired guests cannot resume or leave behind public responses or challenges', async (t) => {
  const { request, client, db } = await serve(t, { mode: 'demo' })
  const invite = await (await request('challenges', { conceptId: 'pair' })).json()
  const viewer = client()
  const first = await viewer('state')
  assert.equal(first.headers.get('cache-control'), 'no-store')
  await viewer('challenges/' + invite.id + '/attempt', {
    choice: 0,
    value: 2,
    text: 'Some reasoning',
    share: true,
  })
  db.database.exec('UPDATE guests SET expires=0 WHERE profile IS NOT NULL')
  assert.equal(
    (await request('profile', { language: 'en', skill: 'dsa', level: 'advanced', goal: 'practice' })).status,
    401,
  )
  const replaced = await (await request('state')).json()
  assert.equal(replaced.profile, null)
  assert.equal((await viewer('challenges/' + invite.id)).status, 404)
  assert.equal(db.database.prepare('SELECT COUNT(*) AS n FROM responses').get()?.n, 0)
})
