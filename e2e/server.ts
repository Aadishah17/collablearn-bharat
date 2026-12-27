import { serveClient } from '../server/web.ts'
import { once } from 'node:events'
import { createApp } from '../server/app.ts'
import { Sarvam, type Transport } from '../server/sarvam.ts'
import { Store } from '../server/store.ts'

// A fresh store and request quota per locale keep suite speed independent of production throttling.
export async function withClassroom(
  mode: 'demo' | Transport,
  run: (origin: string) => Promise<void>,
  sandbox = false,
) {
  const db = new Store(':memory:', { sandbox })
  const app =
    mode === 'demo'
      ? createApp({ db, mode })
      : createApp({ db, mode: 'live', ai: new Sarvam('synthetic-placeholder', mode) })
  serveClient(app)
  const server = app.listen(0, '127.0.0.1')
  try {
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw Error('Missing TCP listener')
    await run('http://127.0.0.1:' + address.port)
  } finally {
    server.closeAllConnections()
    server.close()
    db.close()
  }
}
