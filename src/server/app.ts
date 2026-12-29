import express, { type Express } from 'express'
import type { Api } from '../core/api.ts'

const COOKIE = 'maallem'
const DAYS = 14

/** Puts the API behind HTTP: cookies, safe headers and a check that requests come from our own pages. */
export function createApp(api: Api, options: { secure?: boolean; dist?: string } = {}): Express {
  const app = express()
  app.disable('x-powered-by')
  if (options.secure) app.set('trust proxy', 1)
  app.use((_req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Cross-Origin-Opener-Policy': 'same-origin',
      ...(options.secure ? { 'Strict-Transport-Security': 'max-age=31536000' } : {})
    })
    next()
  })

  app.use('/api', express.json({ limit: '64kb' }), async (req, res) => {
    // Browsers always send Origin with a cross-site write, so another site cannot act for a signed-in user.
    const origin = req.get('origin')
    if (req.method !== 'GET' && origin && new URL(origin).host !== req.get('host')) { res.status(403).json({ error: 'origin' }); return }
    const token = /(?:^|;\s*)maallem=([a-f0-9]{64})/.exec(req.get('cookie') ?? '')?.[1] ?? null
    const query = Object.fromEntries(Object.entries(req.query).filter((e): e is [string, string] => typeof e[1] === 'string'))
    const result = await api({ method: req.method, path: req.path, query, body: req.body, token, ip: req.ip ?? 'unknown' })
    const cookie = { httpOnly: true, sameSite: 'lax' as const, secure: Boolean(options.secure), path: '/' }
    if (result.session) res.cookie(COOKIE, result.session, { ...cookie, maxAge: DAYS * 86400_000 })
    if (result.session === null) res.clearCookie(COOKIE, cookie)
    res.set('Cache-Control', 'no-store').status(result.status).json(result.body)
  })

  if (options.dist) {
    app.use(express.static(options.dist, { index: false, maxAge: '1h' }))
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: options.dist! }))
  }
  app.use((error: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = error.status && error.status < 500 ? error.status : 500
    if (status === 500) console.error(error)
    res.status(status).json({ error: status === 500 ? 'server' : 'request' })
  })
  return app
}
