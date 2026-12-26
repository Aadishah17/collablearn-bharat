import { env } from 'cloudflare:workers'
import { handleAsNodeRequest } from 'cloudflare:node'
import { Buffer } from 'node:buffer'
import { createApp, sendMedia } from '../server/app.ts'
import { LearningStore } from '../server/repository.ts'

const db = new LearningStore(async (sql, ...values) => {
  const result = await env.DB.prepare(sql)
    .bind(...values)
    .all()
  return result.results
})

// The public classroom has no provider credential and cannot switch to paid inference.
const port = 3000
const app = createApp({ db, mode: 'demo', edge: true })
const media = /^\/(?:walkthrough\/classroom\.mp4|spoken\/[a-z-]+\.(?:mp3|wav))$/
// The static host returns a full 200 even for byte ranges. Cache only the public walkthrough.
let film: Buffer | undefined
app.get(media, async (req, res) => {
  const video = req.path.endsWith('.mp4')
  let clip = video ? film : undefined
  if (!clip) {
    const asset = await env.ASSETS.fetch('https://assets.local/media' + req.path)
    if (!asset.ok) return res.status(asset.status).end()
    clip = Buffer.from(await asset.arrayBuffer()) as Buffer
    if (video) film = clip
  }
  res.type(req.path.slice(-3)).set('Cache-Control', 'private, max-age=3600')
  sendMedia(req, res, clip)
})
app.listen(port)

export default {
  async fetch(request: Request) {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) {
      const origin = request.headers.get('Origin')
      if (origin && origin !== url.origin) return Response.json({ error: 'origin' }, { status: 403 })
      return handleAsNodeRequest(port, request)
    }
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
    if (media.test(url.pathname)) return handleAsNodeRequest(port, request)
    if (url.pathname === '/index.html' || !url.pathname.includes('.')) {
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
