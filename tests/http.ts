import assert from 'node:assert/strict'
import type { TestContext } from 'node:test'
import { once } from 'node:events'
import { Store } from '../server/store.ts'
import { createApp } from '../server/app.ts'
import { Sarvam, type Transport } from '../server/sarvam.ts'

export async function serve(
  t: TestContext,
  options: {
    sandbox?: boolean
    filename?: string
    transport?: Transport
    key?: string
    timeout?: number
    mode?: 'live' | 'demo'
    limit?: number
  } = {},
) {
  const db = new Store(options.filename ?? ':memory:', { sandbox: options.sandbox })
  const ai = new Sarvam(
    options.key ?? 'synthetic-placeholder',
    options.transport ??
      (async () => {
        throw Error('Unexpected request')
      }),
    options.timeout,
  )
  const server = createApp({ db, ai, mode: options.mode ?? 'live', limit: options.limit }).listen(0, '127.0.0.1')
  t.after(() => {
    server.closeAllConnections()
    server.close()
    db.close()
  })
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const base = 'http://127.0.0.1:' + address.port + '/api/'
  function client() {
    let cookie = ''
    return async (route: string, body?: unknown, headers: Record<string, string> = {}, signal?: AbortSignal) => {
      const data =
        body instanceof Blob || typeof body === 'string' ? body : body == null ? undefined : JSON.stringify(body)
      const r = await fetch(base + route, {
        method: body === undefined ? 'GET' : body === null ? 'DELETE' : 'POST',
        signal,
        headers: {
          cookie,
          'X-Bharat': '1',
          'Content-Type': body instanceof Blob ? body.type : 'application/json',
          ...headers,
        },
        body: data,
      })
      cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie
      return r
    }
  }
  const request = client()
  assert.equal((await request('state')).status, 200)
  assert.equal(
    (await request('profile', { language: 'mr', skill: 'dsa', level: 'beginner', goal: 'basics' })).status,
    200,
  )
  return { request, client, db, base }
}
