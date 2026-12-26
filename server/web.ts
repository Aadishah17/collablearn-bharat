import express from 'express'
import { resolve } from 'node:path'
export function serveClient(app: express.Express, googleClient = '') {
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
