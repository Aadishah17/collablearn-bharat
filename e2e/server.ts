import express from 'express'
import { once } from 'node:events'
import { createApp } from '../server/app'
import { Sarvam, type Transport } from '../server/sarvam'
import { Store } from '../server/store'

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
  app.use(express.static('dist'))
  app.get('/{*page}', (req, res) => {
    if (req.accepts('html') && !req.path.includes('.')) res.sendFile('index.html', { root: 'dist' })
    else res.sendStatus(404)
  })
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
