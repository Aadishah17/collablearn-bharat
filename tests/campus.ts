import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import type { serve } from './http.ts'
export type Client = Awaited<ReturnType<typeof serve>>['request']
export async function ok(client: Client, route: string, body?: unknown, code = 200) {
  const r = await client(route, body)
  const result = await r.json()
  assert.equal(r.status, code, route + ' ' + String(result?.error ?? ''))
  return result
}
export async function join(client: Client, name = 'Anaya', duplicate?: string) {
  await ok(client, 'state')
  const input = { name, email: duplicate ?? randomUUID() + '@example.test', password: ' ' + randomUUID() + ' ' }
  const { id } = await ok(client, 'hub/register', input, 201)
  assert.match(id, /^[a-f0-9-]{36}$/)
  return { id, ...input }
}
