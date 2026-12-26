import { env } from 'cloudflare:workers'
import { handleAsNodeRequest } from 'cloudflare:node'
import { createApp } from '../server/app.ts'
import { LearningStore } from '../server/repository.ts'

const db = new LearningStore(async (sql, ...values) => {
  const result = await env.DB.prepare(sql)
    .bind(...values)
    .all()
  return result.results
})

// The public classroom has no provider credential and cannot switch to paid inference.
const port = 3000
createApp({ db, mode: 'demo', edge: true }).listen(port)

export default {
  async fetch(request: Request) {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) {
      const origin = request.headers.get('Origin')
      if (origin && origin !== url.origin) return Response.json({ error: 'origin' }, { status: 403 })
      return handleAsNodeRequest(port, request)
    }
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
    if (url.pathname === '/' || !url.pathname.includes('.')) {
      return new Response(request.method === 'HEAD' ? null : __SHELL__, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy':
            "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; media-src 'self' blob:; form-action 'self'; img-src 'self' data:",
          'Cache-Control': 'no-cache',
          'Referrer-Policy': 'no-referrer',
          'Permissions-Policy': 'camera=(), geolocation=(), microphone=(self)',
          'X-Content-Type-Options': 'nosniff',
        },
      })
    }
    return env.ASSETS.fetch(request)
  },
}
