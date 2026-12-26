import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { LearningStore } from '../server/repository.ts'
import { createApp } from '../server/app.ts'
import { Store } from '../server/store.ts'
import { once } from 'node:events'

test('hosted cookies are secure and each edge client has its own request limit without timers', async (t) => {
  const db = new Store(':memory:')
  const timer = t.mock.method(globalThis, 'setInterval')
  const server = createApp({ db, mode: 'demo', edge: true, limit: 1 }).listen(0, '127.0.0.1')
  t.after(() => {
    server.close()
    db.close()
  })
  await once(server, 'listening')
  assert.equal(timer.mock.callCount(), 0)
  timer.mock.restore()
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const call = (ip: string) =>
    fetch('http://127.0.0.1:' + address.port + '/api/state', {
      headers: { 'X-Bharat': '1', 'CF-Connecting-IP': ip },
    })
  const res = await call('192.0.2.1')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('set-cookie') ?? '', /HttpOnly; Secure; SameSite=Lax/)
  assert.equal((await call('192.0.2.1')).status, 429)
  assert.equal((await call('192.0.2.2')).status, 200)
})

test('the hosted migration and asynchronous driver preserve single-use grading and guest privacy', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const ddl = readFileSync('drizzle/0000_classroom.sql', 'utf8')
  for (const statement of ddl.split('--> statement-breakpoint')) db.exec(statement)
  const store = new LearningStore(async (sql, ...args) => db.prepare(sql).all(...args))
  await store.add('a')
  await store.add('b')
  const { ticket } = await store.issue('a', 'pair', 'core')
  assert.equal(await store.check('b', ticket, 1, 1), null)
  const concurrent = await Promise.all([store.check('a', ticket, 1, 1), store.check('a', ticket, 1, 1)])
  assert.equal(concurrent.filter((r) => r?.passed).length, 1)
  assert.equal((await store.history('a')).length, 1)
  const id = await store.createChallenge('a', 'pair', 'mr')
  await store.respond('a', id, 0, 2, 'I sorted before comparing.')
  assert.deepEqual((await store.challenge('b', id))?.others, [])
  await store.respond('b', id, 1, 2, null)
  assert.equal((await store.challenge('b', id))?.others.length, 1)
  assert.deepEqual((await store.challenge('a', id))?.others, [])
  assert.equal(await store.revoke('b', id), false)
  await store.remove('a')
  assert.equal(await store.challenge('b', id), null)
  assert.equal((await store.invites('b')).length, 0)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM responses').get()?.n, 0)
})
