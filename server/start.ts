import { existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import express from 'express'
import { Store } from './store.ts'
import { createApp } from './app.ts'

const sandbox = process.argv.includes('--sandbox')
if (sandbox && process.env.PUBLIC_ORIGIN) throw Error('Use the sandbox only on localhost')
const port = Number(process.env.PORT ?? 4173)
const filename = sandbox ? ':memory:' : (process.env.DATABASE_PATH ?? 'data/bharat.sqlite')
const mode = sandbox ? 'demo' : (process.env.BHARAT_MODE ?? 'demo')
const origin = process.env.PUBLIC_ORIGIN || undefined
if (existsSync('dist/server/index.js')) throw new Error('Build the Node client with npm run build before starting')
if (mode !== 'demo' && mode !== 'live') throw new Error('Choose BHARAT_MODE=demo or live')
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT')
if (origin && (!origin.startsWith('https://') || new URL(origin).origin !== origin))
  throw new Error('PUBLIC_ORIGIN needs an exact HTTPS origin')
mkdirSync(dirname(filename), { recursive: true })
const googleClient = sandbox ? '' : process.env.GOOGLE_CLIENT_ID || ''
if (googleClient && !/^[\w-]{3,160}\.apps\.googleusercontent\.com$/.test(googleClient))
  throw new Error('Invalid GOOGLE_CLIENT_ID')
const db = new Store(filename, { googleClient, sandbox })
const app = createApp({ db, mode, origin })
const dev = process.argv.includes('--dev')
if (dev) {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' })
  app.use(vite.middlewares)
} else {
  app.use((_req, res, next) => {
    res.set(
      'Content-Security-Policy',
      "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; media-src 'self' blob:; form-action 'self'; img-src 'self' data: https://www.gstatic.com https://pay.google.com; style-src 'self' 'unsafe-inline'" +
        (googleClient
          ? "; script-src 'self' https://pay.google.com/gp/p/js/pay.js https://accounts.google.com/gsi/client; frame-src https://pay.google.com https://accounts.google.com https://pretextbook.org https://www.pretextbook.org https://runestone.academy; connect-src 'self' https://pay.google.com https://accounts.google.com/gsi/; style-src-elem 'self' 'unsafe-inline' https://accounts.google.com/gsi/style"
          : "; script-src 'self' https://pay.google.com/gp/p/js/pay.js; connect-src 'self' https://pay.google.com; frame-src https://pay.google.com https://pretextbook.org https://www.pretextbook.org https://runestone.academy"),
    )
    next()
  })
  app.use(express.static('dist'))
  app.get('/{*path}', (req, res) => {
    if (/^\/(assets|spoken|walkthrough)\//.test(req.path) || !req.accepts('html')) {
      res.status(404).end()
      return
    }
    res.sendFile(resolve('dist/index.html'))
  })
}
app.listen(port, dev || !origin ? '127.0.0.1' : '0.0.0.0', () => {
  console.log(`CollabLearn Bharat (${mode}) · ${origin ?? 'http://127.0.0.1:' + port}`)
})
