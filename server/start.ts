import { existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { serveClient } from './web.ts'
import { Store } from './store.ts'
import { createApp } from './app.ts'

const sandbox = process.argv.includes('--sandbox')
const live = process.argv.includes('--live')
if (live && (sandbox || process.env.PUBLIC_ORIGIN || !process.env.SARVAM_API_KEY?.trim()))
  throw Error('Live mode requires a server SARVAM_API_KEY, localhost and a non-sandbox database')
if (sandbox && process.env.PUBLIC_ORIGIN) throw Error('Use the sandbox only on localhost')
const port = Number(process.env.PORT ?? 4173)
const filename = sandbox ? ':memory:' : (process.env.DATABASE_PATH ?? 'data/bharat.sqlite')
const mode = live ? 'live' : sandbox ? 'demo' : (process.env.BHARAT_MODE ?? 'demo')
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
  serveClient(app, googleClient)
}
app.listen(port, dev || !origin ? '127.0.0.1' : '0.0.0.0', () => {
  console.log(`CollabLearn Bharat (${mode}) · ${origin ?? 'http://127.0.0.1:' + port}`)
})
