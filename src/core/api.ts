import { z } from 'zod'
import { CERTS, CITIES, CITY_NAMES, CONTRACTS, distanceKm, FINAL, fold, MAX_DAY, MIN_DAY, MOVES, phoneNumber, regionOf, STATUSES, TRADE_WORDS, TRADES, type Cert, type City, type Status, type Trade } from './catalog.ts'
import { checkPassword, hashPassword, hashToken, newToken } from './crypto.ts'
import { transaction, type Db, type Value } from './db.ts'
import { match } from './match.ts'
import type { Alert, Application, Job, Me, Message, Role, Step, WorkerCard, WorkerProfile } from './types.ts'

export interface Request { method: string; path: string; query?: Record<string, string>; body?: unknown; token?: string | null; ip?: string }
/** `session` is a new token to keep, or null to forget the current one. */
export interface Response { status: number; body: unknown; session?: string | null }
export interface Options { now?: () => Date; passwordRounds?: number }

export class Fail extends Error {
  status: number
  code: string
  fields: Record<string, string> | undefined
  constructor(status: number, code: string, fields?: Record<string, string>) { super(code); this.status = status; this.code = code; this.fields = fields }
}

const day = z.iso.date('date')
const line = (max: number) => z.string().trim().min(1, 'required').max(max, 'long')
const text = (max: number) => z.string().trim().max(max, 'long')
const email = z.string().trim().toLowerCase().max(200, 'long').pipe(z.email('email'))
const noEmail = z.literal('').transform(() => null)
const phone = z.string().trim().min(1, 'required').max(30, 'phone').transform((v, c) => { const p = phoneNumber(v); if (!p) c.addIssue({ code: 'custom', message: 'phone' }); return p ?? '' })
const ice = z.string().transform((v) => v.replace(/\s/g, '')).pipe(z.string().min(1, 'required').regex(/^\d{15}$/, 'ice'))
const pay = z.number('number').min(MIN_DAY, 'pay').max(MAX_DAY, 'pay')
const password = z.string().min(10, 'short').max(200, 'long')

const Register = z.discriminatedUnion('role', [
  z.object({ role: z.literal('worker'), name: line(80), phone, email: z.union([noEmail, email]).default(null), password, trade: z.enum(TRADES, 'required'), city: z.enum(CITY_NAMES, 'required') }),
  z.object({ role: z.literal('company'), name: line(80), email, password, company: line(100), ice, city: z.enum(CITY_NAMES, 'required') })
])
const Worker = z.object({
  name: line(80), trade: z.enum(TRADES, 'required'), years: z.int('number').min(0, 'number').max(60, 'number'), city: z.enum(CITY_NAMES, 'required'),
  radius: z.int().min(10).max(2000), rate: pay.nullable(), available: day.nullable(), phone, email: z.union([noEmail, z.null(), email]).default(null), about: text(800), visible: z.boolean(),
  certs: z.array(z.object({ code: z.enum(CERTS), expires: day.nullable() })).max(CERTS.length),
  past: z.array(z.object({ title: line(80), company: line(100), from: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'date'), to: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'date').nullable() }).refine((p) => !p.to || p.to >= p.from, { message: 'order', path: ['to'] })).max(20)
})
const Company = z.object({ name: line(80), company: line(100), city: z.enum(CITY_NAMES, 'required'), size: z.enum(['1-10', '11-50', '51-250', '250+']), ice, about: text(800) })
const JobInput = z.object({
  title: line(100), trade: z.enum(TRADES, 'required'), city: z.enum(CITY_NAMES, 'required'), contract: z.enum(CONTRACTS), payMin: pay, payMax: pay,
  start: day, positions: z.int('number').min(1, 'number').max(200, 'number'), years: z.int('number').min(0, 'number').max(40, 'number'), housing: z.boolean(), transport: z.boolean(),
  description: z.string().trim().min(40, 'short').max(4000, 'long'), certs: z.array(z.enum(CERTS)).max(CERTS.length),
  // Declaring workers to the CNSS is the law, so a job without this promise is not published.
  declared: z.literal(true, 'declare')
}).refine((j) => j.payMax >= j.payMin, { message: 'order', path: ['payMax'] })

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body)
  if (result.success) return result.data
  const fields: Record<string, string> = {}
  for (const issue of result.error.issues) fields[issue.path.join('.')] ??= /^[a-z]+$/.test(issue.message) ? issue.message : 'invalid'
  throw new Fail(422, 'invalid', fields)
}

type Row = Record<string, Value>
interface User { id: number; role: Role; name: string; email: string | null; phone: string | null }
interface Context { db: Db; user: User; id: number; query: Record<string, string>; body: unknown; now: string; today: string; options: Options }

/* ---------- reading ---------- */

function workerProfile(db: Db, id: number): WorkerProfile {
  const w = db.get(`SELECT w.*, u.phone FROM workers w JOIN users u ON u.id = w.user_id WHERE w.user_id = ?`, id)!
  return {
    trade: w.trade as Trade | null, years: w.years as number, city: w.city as City | null, radius: w.radius as number, rate: w.rate as number | null, available: w.available as string | null,
    phone: (w.phone as string | null) ?? '', about: w.about as string, visible: Boolean(w.visible),
    certs: db.all<{ code: Cert; expires: string | null }>(`SELECT code, expires FROM worker_certs WHERE user_id = ? ORDER BY code`, id).map((c) => ({ ...c })),
    past: db.all(`SELECT title, company, since, until FROM worker_past WHERE user_id = ? ORDER BY COALESCE(until, '9999') DESC, since DESC`, id)
      .map((p) => ({ title: p.title as string, company: p.company as string, from: p.since as string, to: p.until as string | null }))
  }
}

const JOB = `SELECT j.*, c.company, c.city AS company_city, c.size, c.ice, c.about, (SELECT group_concat(code) FROM job_certs WHERE job_id = j.id) AS certs FROM jobs j JOIN companies c ON c.user_id = j.company_id`
const toJob = (r: Row): Job => ({
  id: r.id as number, title: r.title as string, trade: r.trade as Trade, city: r.city as City, contract: r.contract as Job['contract'], payMin: r.pay_min as number, payMax: r.pay_max as number, start: r.start as string,
  positions: r.positions as number, years: r.years as number, housing: Boolean(r.housing), transport: Boolean(r.transport), description: r.description as string, status: r.status as Job['status'], created: r.created as string,
  certs: r.certs ? ((r.certs as string).split(',').sort() as Cert[]) : [],
  company: { id: r.company_id as number, name: r.company as string, city: r.company_city as City, size: r.size as string, ice: r.ice as string, about: r.about as string }
})

function forWorker(db: Db, job: Job, workerId: number, profile: WorkerProfile): Job {
  const applied = db.get<{ id: number; status: Status }>(`SELECT id, status FROM applications WHERE job_id = ? AND worker_id = ?`, job.id, workerId)
  return {
    ...job, match: match(job, profile), applied: applied ? { ...applied } : null,
    saved: Boolean(db.get(`SELECT 1 AS x FROM saved WHERE job_id = ? AND worker_id = ?`, job.id, workerId)), invited: Boolean(db.get(`SELECT 1 AS x FROM invites WHERE job_id = ? AND worker_id = ?`, job.id, workerId))
  }
}

function application(db: Db, id: number, viewer: { id: number; role: Role }): Application {
  const a = db.get(`SELECT a.*, u.name, u.email FROM applications a JOIN users u ON u.id = a.worker_id WHERE a.id = ?`, id)!
  const job = toJob(db.get(`${JOB} WHERE j.id = ?`, a.job_id!)!), profile = workerProfile(db, a.worker_id as number)
  // Phone and email are shared only once the company is seriously interested.
  const contact = viewer.role === 'worker' || ['interview', 'offer', 'hired'].includes(a.status as string)
  return {
    id, status: a.status as Status, message: a.message as string, created: a.created as string, updated: a.updated as string,
    unread: db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM messages WHERE application_id = ? AND sender_id <> ? AND read = 0`, id, viewer.id)!.n,
    offer: a.offer_pay ? { pay: a.offer_pay as number, start: a.offer_start as string } : null,
    job: { id: job.id, title: job.title, trade: job.trade, city: job.city, company: job.company.name, start: job.start, payMin: job.payMin, payMax: job.payMax },
    worker: { id: a.worker_id as number, name: a.name as string, profile: contact ? profile : { ...profile, phone: '' }, ...(contact ? { email: a.email as string | null } : {}) },
    match: match(job, profile), steps: db.all<{ status: Status; at: string; by: Role }>(`SELECT status, at, by FROM steps WHERE application_id = ? ORDER BY id`, id).map((s): Step => ({ ...s }))
  }
}

/* ---------- checks ---------- */

function ownJob(c: Context) {
  const job = c.db.get(`SELECT * FROM jobs WHERE id = ? AND company_id = ?`, c.id, c.user.id)
  if (!job) throw new Fail(404, 'notfound')
  return job
}
/** Returns the application only if it belongs to this worker or to this company. Others get the same answer as for a missing one. */
function ownApplication(c: Context) {
  const a = c.db.get(`SELECT a.*, j.company_id, j.title, j.positions FROM applications a JOIN jobs j ON j.id = a.job_id WHERE a.id = ? AND ${c.user.role === 'worker' ? 'a.worker_id' : 'j.company_id'} = ?`, c.id, c.user.id)
  if (!a) throw new Fail(404, 'notfound')
  return a
}
const alert = (c: Context, userId: Value, kind: Alert['kind'], data: Alert['data']) => c.db.run(`INSERT INTO alerts (user_id, kind, data, at) VALUES (?, ?, ?, ?)`, userId, kind, JSON.stringify(data), c.now)
const step = (c: Context, applicationId: Value, status: Status) => {
  c.db.run(`UPDATE applications SET status = ?, updated = ? WHERE id = ?`, status, c.now, applicationId)
  c.db.run(`INSERT INTO steps (application_id, status, by, at) VALUES (?, ?, ?, ?)`, applicationId, status, c.user.role, c.now)
}

/** Allows `max` tries for a key in 15 minutes. */
function limit(db: Db, key: string, max: number, now: number) {
  db.run(`DELETE FROM attempts WHERE at < ?`, now - 900_000)
  if (db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM attempts WHERE key = ?`, key)!.n >= max) throw new Fail(429, 'slow')
  db.run(`INSERT INTO attempts (key, at) VALUES (?, ?)`, key, now)
}

function saveWorker(db: Db, id: number, w: z.infer<typeof Worker>) {
  for (const key of ['phone', 'email'] as const) if (w[key] && db.get(`SELECT 1 AS x FROM users WHERE ${key} = ? AND id <> ?`, w[key], id)) throw new Fail(409, 'invalid', { [key]: 'taken' })
  db.run(`UPDATE users SET name = ?, phone = ?, email = ? WHERE id = ?`, w.name, w.phone, w.email, id)
  db.run(`UPDATE workers SET trade = ?, years = ?, city = ?, radius = ?, rate = ?, available = ?, about = ?, visible = ? WHERE user_id = ?`, w.trade, w.years, w.city, w.radius, w.rate, w.available, w.about, Number(w.visible), id)
  db.run(`DELETE FROM worker_certs WHERE user_id = ?`, id)
  for (const c of w.certs) db.run(`INSERT OR REPLACE INTO worker_certs (user_id, code, expires) VALUES (?, ?, ?)`, id, c.code, c.expires)
  db.run(`DELETE FROM worker_past WHERE user_id = ?`, id)
  for (const p of w.past) db.run(`INSERT INTO worker_past (user_id, title, company, since, until) VALUES (?, ?, ?, ?, ?)`, id, p.title, p.company, p.from, p.to)
}
function saveJobCerts(db: Db, id: number, certs: Cert[]) {
  db.run(`DELETE FROM job_certs WHERE job_id = ?`, id)
  for (const code of new Set(certs)) db.run(`INSERT INTO job_certs (job_id, code) VALUES (?, ?)`, id, code)
}

/* ---------- routes that need an account ---------- */

type Handler = (c: Context) => unknown
const routes: [method: string, path: string, role: Role | 'any', handler: Handler][] = [
  ['GET', '/profile', 'worker', (c) => ({ name: c.user.name, email: c.user.email ?? '', ...workerProfile(c.db, c.user.id) })],
  ['PUT', '/profile', 'worker', (c) => { const w = parse(Worker, c.body); transaction(c.db, () => saveWorker(c.db, c.user.id, w)); return { ok: true } }],
  ['GET', '/company', 'company', (c) => ({ name: c.user.name, ...c.db.get<Row>(`SELECT company, city, size, ice, about FROM companies WHERE user_id = ?`, c.user.id) })],
  ['PUT', '/company', 'company', (c) => {
    const p = parse(Company, c.body)
    c.db.run(`UPDATE users SET name = ? WHERE id = ?`, p.name, c.user.id)
    c.db.run(`UPDATE companies SET company = ?, city = ?, size = ?, ice = ?, about = ? WHERE user_id = ?`, p.company, p.city, p.size, p.ice, p.about, c.user.id)
    return { ok: true }
  }],

  ['PUT', '/jobs/:id/saved', 'worker', (c) => {
    const { saved } = parse(z.object({ saved: z.boolean() }), c.body)
    if (!c.db.get(`SELECT 1 AS x FROM jobs WHERE id = ?`, c.id)) throw new Fail(404, 'notfound')
    if (saved) c.db.run(`INSERT OR IGNORE INTO saved (worker_id, job_id) VALUES (?, ?)`, c.user.id, c.id)
    else c.db.run(`DELETE FROM saved WHERE worker_id = ? AND job_id = ?`, c.user.id, c.id)
    return { saved }
  }],
  ['POST', '/jobs/:id/apply', 'worker', (c) => {
    const { message } = parse(z.object({ message: text(1500) }), c.body)
    const job = c.db.get(`SELECT * FROM jobs WHERE id = ?`, c.id)
    if (!job) throw new Fail(404, 'notfound')
    if (job.status !== 'open') throw new Fail(409, 'closed')
    if (c.db.get(`SELECT 1 AS x FROM applications WHERE job_id = ? AND worker_id = ?`, c.id, c.user.id)) throw new Fail(409, 'applied')
    return transaction(c.db, () => {
      const id = c.db.run(`INSERT INTO applications (job_id, worker_id, message, created, updated) VALUES (?, ?, ?, ?, ?)`, c.id, c.user.id, message, c.now, c.now)
      step(c, id, 'sent')
      alert(c, job.company_id!, 'applied', { application: id, job: c.id, title: job.title as string, name: c.user.name })
      return { id }
    })
  }],

  ['GET', '/my/jobs', 'company', (c) => c.db.all(`${JOB} WHERE j.company_id = ? ORDER BY (j.status = 'closed'), j.created DESC, j.id DESC`, c.user.id).map((r) => {
    const counts = Object.fromEntries(c.db.all<{ status: Status; n: number }>(`SELECT status, COUNT(*) AS n FROM applications WHERE job_id = ? GROUP BY status`, r.id!).map((x) => [x.status, x.n]))
    return { ...toJob(r), counts, hired: counts.hired ?? 0 }
  })],
  ['POST', '/jobs', 'company', (c) => {
    const j = parse(JobInput, c.body)
    if (j.start < c.today) throw new Fail(422, 'invalid', { start: 'past' })
    return transaction(c.db, () => {
      const id = c.db.run(`INSERT INTO jobs (company_id, title, trade, city, contract, pay_min, pay_max, start, positions, years, housing, transport, description, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        c.user.id, j.title, j.trade, j.city, j.contract, j.payMin, j.payMax, j.start, j.positions, j.years, Number(j.housing), Number(j.transport), j.description, c.now)
      saveJobCerts(c.db, id, j.certs)
      return { id }
    })
  }],
  ['PUT', '/jobs/:id', 'company', (c) => {
    const old = ownJob(c), j = parse(JobInput, c.body)
    if (j.start < c.today && j.start !== old.start) throw new Fail(422, 'invalid', { start: 'past' })
    transaction(c.db, () => {
      c.db.run(`UPDATE jobs SET title = ?, trade = ?, city = ?, contract = ?, pay_min = ?, pay_max = ?, start = ?, positions = ?, years = ?, housing = ?, transport = ?, description = ? WHERE id = ?`,
        j.title, j.trade, j.city, j.contract, j.payMin, j.payMax, j.start, j.positions, j.years, Number(j.housing), Number(j.transport), j.description, c.id)
      saveJobCerts(c.db, c.id, j.certs)
    })
    return { id: c.id }
  }],
  ['PUT', '/jobs/:id/status', 'company', (c) => {
    ownJob(c)
    const { status } = parse(z.object({ status: z.enum(['open', 'paused', 'closed']) }), c.body)
    c.db.run(`UPDATE jobs SET status = ? WHERE id = ?`, status, c.id)
    return { status }
  }],
  ['GET', '/jobs/:id/applications', 'company', (c) => {
    ownJob(c)
    return c.db.all<{ id: number }>(`SELECT id FROM applications WHERE job_id = ?`, c.id).map((a) => application(c.db, a.id, c.user)).sort((a, b) => b.match.score - a.match.score || a.id - b.id)
  }],
  ['GET', '/workers', 'company', (c): WorkerCard[] => {
    const jobId = Number(c.query.job) || 0
    const row = jobId ? c.db.get(`${JOB} WHERE j.id = ? AND j.company_id = ?`, jobId, c.user.id) : undefined
    const job = row ? toJob(row) : null
    const { trade, cert } = c.query
    return c.db.all<{ id: number; name: string }>(`SELECT u.id, u.name FROM users u JOIN workers w ON w.user_id = u.id WHERE w.visible = 1 AND w.trade IS NOT NULL AND (? = '' OR w.trade = ?)`, trade ?? '', trade ?? '').map((u) => {
      const { phone: _phone, ...profile } = workerProfile(c.db, u.id)
      return {
        id: u.id, name: u.name, profile, match: job ? match(job, profile) : null,
        invited: Boolean(job && c.db.get(`SELECT 1 AS x FROM invites WHERE job_id = ? AND worker_id = ?`, job.id, u.id)), applied: Boolean(job && c.db.get(`SELECT 1 AS x FROM applications WHERE job_id = ? AND worker_id = ?`, job.id, u.id))
      }
    }).filter((w) => !cert || w.profile.certs.some((x) => x.code === cert && (!x.expires || x.expires >= c.today))).sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0) || b.profile.years - a.profile.years || a.id - b.id).slice(0, 60)
  }],
  ['POST', '/jobs/:id/invite', 'company', (c) => {
    const job = ownJob(c), { worker } = parse(z.object({ worker: z.int() }), c.body)
    if (job.status !== 'open') throw new Fail(409, 'closed')
    if (!c.db.get(`SELECT 1 AS x FROM workers WHERE user_id = ? AND visible = 1`, worker)) throw new Fail(404, 'notfound')
    if (c.db.get(`SELECT 1 AS x FROM invites WHERE job_id = ? AND worker_id = ?`, c.id, worker)) return { ok: true }
    c.db.run(`INSERT INTO invites (worker_id, job_id, created) VALUES (?, ?, ?)`, worker, c.id, c.now)
    alert(c, worker, 'invited', { job: c.id, title: job.title as string, company: c.db.get<{ company: string }>(`SELECT company FROM companies WHERE user_id = ?`, c.user.id)!.company })
    return { ok: true }
  }],

  ['GET', '/applications', 'any', (c) => c.db.all<{ id: number }>(`SELECT a.id FROM applications a JOIN jobs j ON j.id = a.job_id WHERE ${c.user.role === 'worker' ? 'a.worker_id' : 'j.company_id'} = ? ORDER BY a.updated DESC, a.id DESC`, c.user.id).map((a) => application(c.db, a.id, c.user))],
  ['GET', '/applications/:id', 'any', (c) => {
    const a = ownApplication(c)
    // Opening an application is what marks it as seen, so workers are never left guessing.
    if (c.user.role === 'company' && a.status === 'sent') transaction(c.db, () => { step(c, c.id, 'viewed'); alert(c, a.worker_id!, 'status', { application: c.id, title: a.title as string, status: 'viewed' }) })
    return application(c.db, c.id, c.user)
  }],
  ['POST', '/applications/:id/status', 'any', (c) => {
    const a = ownApplication(c)
    const input = parse(z.object({ status: z.enum(STATUSES), offer: z.object({ pay, start: day }).optional() }), c.body)
    if (!MOVES[c.user.role][a.status as Status]?.includes(input.status)) throw new Fail(409, 'move')
    if (input.status === 'offer') {
      if (!input.offer) throw new Fail(422, 'invalid', { 'offer.pay': 'required' })
      if (input.offer.start < c.today) throw new Fail(422, 'invalid', { 'offer.start': 'past' })
    }
    const hired = () => c.db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM applications WHERE job_id = ? AND status = 'hired'`, a.job_id!)!.n
    if (input.status === 'hired' && hired() >= (a.positions as number)) throw new Fail(409, 'full')
    transaction(c.db, () => {
      if (input.offer && input.status === 'offer') c.db.run(`UPDATE applications SET offer_pay = ?, offer_start = ? WHERE id = ?`, input.offer.pay, input.offer.start, c.id)
      step(c, c.id, input.status)
      const other = c.user.role === 'worker' ? a.company_id : a.worker_id
      alert(c, other!, 'status', { application: c.id, title: a.title as string, status: input.status, ...(c.user.role === 'worker' ? { name: c.user.name } : {}) })
      // The job closes by itself when the last place is taken.
      if (input.status === 'hired' && hired() >= (a.positions as number)) {
        c.db.run(`UPDATE jobs SET status = 'closed' WHERE id = ?`, a.job_id!)
        alert(c, a.company_id!, 'filled', { job: a.job_id as number, title: a.title as string })
      }
    })
    return application(c.db, c.id, c.user)
  }],
  ['GET', '/applications/:id/messages', 'any', (c): Message[] => {
    ownApplication(c)
    c.db.run(`UPDATE messages SET read = 1 WHERE application_id = ? AND sender_id <> ?`, c.id, c.user.id)
    return c.db.all(`SELECT * FROM messages WHERE application_id = ? ORDER BY id`, c.id).map((m) => ({ id: m.id as number, mine: m.sender_id === c.user.id, body: m.body as string, at: m.at as string, read: Boolean(m.read) }))
  }],
  ['POST', '/applications/:id/messages', 'any', (c) => {
    const a = ownApplication(c), { body } = parse(z.object({ body: line(2000) }), c.body)
    if (FINAL.includes(a.status as Status) && a.status !== 'hired') throw new Fail(409, 'ended')
    return { id: c.db.run(`INSERT INTO messages (application_id, sender_id, body, at) VALUES (?, ?, ?, ?)`, c.id, c.user.id, body, c.now) }
  }],

  ['GET', '/alerts', 'any', (c): Alert[] => c.db.all(`SELECT * FROM alerts WHERE user_id = ? ORDER BY id DESC LIMIT 40`, c.user.id).map((a) => ({ id: a.id as number, kind: a.kind as Alert['kind'], data: JSON.parse(a.data as string), at: a.at as string, read: Boolean(a.read) }))],
  ['POST', '/alerts/read', 'any', (c) => { c.db.run(`UPDATE alerts SET read = 1 WHERE user_id = ?`, c.user.id); return { ok: true } }],
  ['GET', '/account/data', 'any', (c) => ({
    account: { ...c.db.get<Row>(`SELECT email, phone, role, name, created FROM users WHERE id = ?`, c.user.id) },
    profile: c.user.role === 'worker' ? workerProfile(c.db, c.user.id) : { ...c.db.get<Row>(`SELECT company, city, size, ice, about FROM companies WHERE user_id = ?`, c.user.id) },
    applications: c.user.role === 'worker' ? c.db.all(`SELECT j.title, a.status, a.message, a.created FROM applications a JOIN jobs j ON j.id = a.job_id WHERE a.worker_id = ?`, c.user.id) : [],
    messages: c.db.all(`SELECT body, at FROM messages WHERE sender_id = ?`, c.user.id)
  })]
]

/* ---------- entry point ---------- */

export function createApi(db: Db, options: Options = {}) {
  const clock = options.now ?? (() => new Date())
  // Checked when the email is unknown, so a wrong email takes as long as a wrong password.
  const decoy = hashPassword('no such account', options.passwordRounds)

  async function sessionUser(token: string | null | undefined, now: string) {
    if (!token) return null
    const u = db.get<User>(`SELECT u.id, u.role, u.name, u.email, u.phone FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?`, await hashToken(token), now)
    return u ? { ...u } : null
  }
  async function open(userId: number, now: Date) {
    const token = newToken()
    db.run(`DELETE FROM sessions WHERE expires < ?`, now.toISOString())
    db.run(`INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)`, await hashToken(token), userId, new Date(now.getTime() + 14 * 86400_000).toISOString())
    return token
  }
  const me = (u: User): Me => {
    const company = u.role === 'company' ? db.get<{ company: string }>(`SELECT company FROM companies WHERE user_id = ?`, u.id)!.company : undefined
    return {
      ...u, ...(company ? { company } : {}), alerts: db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM alerts WHERE user_id = ? AND read = 0`, u.id)!.n,
      unread: db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM messages m JOIN applications a ON a.id = m.application_id JOIN jobs j ON j.id = a.job_id WHERE m.read = 0 AND m.sender_id <> ? AND (a.worker_id = ? OR j.company_id = ?)`, u.id, u.id, u.id)!.n
    }
  }

  async function route(r: Request): Promise<Response> {
    const date = clock(), now = date.toISOString(), today = now.slice(0, 10), ip = r.ip ?? 'local', query = r.query ?? {}
    const at = `${r.method} ${r.path}`

    if (at === 'POST /register') {
      const input = parse<z.infer<typeof Register>>(Register, r.body)
      limit(db, `register:${ip}`, 10, date.getTime())
      const hash = await hashPassword(input.password, options.passwordRounds)
      const phone = input.role === 'worker' ? input.phone : null
      if (phone && db.get(`SELECT 1 AS x FROM users WHERE phone = ?`, phone)) throw new Fail(409, 'invalid', { phone: 'taken' })
      if (input.email && db.get(`SELECT 1 AS x FROM users WHERE email = ?`, input.email)) throw new Fail(409, 'invalid', { email: 'taken' })
      const id = transaction(db, () => {
        const user = db.run(`INSERT INTO users (email, phone, password, role, name, created) VALUES (?, ?, ?, ?, ?, ?)`, input.email, phone, hash, input.role, input.name, now)
        if (input.role === 'worker') db.run(`INSERT INTO workers (user_id, trade, city) VALUES (?, ?, ?)`, user, input.trade, input.city)
        else db.run(`INSERT INTO companies (user_id, company, city, size, ice) VALUES (?, ?, ?, '1-10', ?)`, user, input.company, input.city, input.ice)
        return user
      })
      return { status: 201, body: me({ id, role: input.role, name: input.name, email: input.email, phone }), session: await open(id, date) }
    }
    if (at === 'POST /login') {
      const input = parse(z.object({ login: line(200), password: z.string().min(1, 'required').max(200), role: z.enum(['worker', 'company']) }), r.body)
      limit(db, `login:${ip}`, 30, date.getTime())
      // Workers sign in with a phone number, written any way they like, or with an email.
      const login = input.login.includes('@') ? input.login.toLowerCase() : phoneNumber(input.login)
      if (!login) throw new Fail(422, 'invalid', { login: 'login' })
      limit(db, `login:${login}`, 8, date.getTime())
      const u = db.get<User & { password: string }>(`SELECT * FROM users WHERE email = ? OR phone = ?`, login, login)
      if (!(await checkPassword(input.password, u?.password ?? (await decoy))) || !u) throw new Fail(401, 'login')
      // The password was right, so it is safe to say that the other door is the correct one.
      if (u.role !== input.role) throw new Fail(403, u.role === 'worker' ? 'useworker' : 'usecompany')
      db.run(`DELETE FROM attempts WHERE key = ?`, `login:${login}`)
      return { status: 200, body: me({ id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phone }), session: await open(u.id, date) }
    }
    if (at === 'POST /logout') {
      if (r.token) db.run(`DELETE FROM sessions WHERE token = ?`, await hashToken(r.token))
      return { status: 200, body: { ok: true }, session: null }
    }

    const user = await sessionUser(r.token, now)
    if (at === 'GET /me') return { status: 200, body: user ? me(user) : null }

    if (at === 'GET /jobs') {
      const profile = user?.role === 'worker' ? workerProfile(db, user.id) : null
      const words = fold(query.q ?? '').split(/\s+/).filter(Boolean).slice(0, 6).map((w) => w.replace(/^ال(?=.{3})/, ''))
      let jobs = db.all(`${JOB} WHERE j.status = 'open' ORDER BY j.created DESC, j.id DESC`).map(toJob)
      const total: Partial<Record<Trade, number>> = {}
      for (const j of jobs) total[j.trade] = (total[j.trade] ?? 0) + 1
      jobs = jobs.filter((j) =>
        (!query.trade || j.trade === query.trade) && (!query.region || regionOf(j.city) === query.region) && (!query.contract || j.contract === query.contract) &&
        (!query.housing || j.housing) && (!query.pay || j.payMax >= Number(query.pay)) &&
        (!query.near || !(query.near in CITIES) || distanceKm(query.near as City, j.city) <= (Number(query.km) || 50)) &&
        (!words.length || ((text) => words.every((w) => text.includes(w)))(fold(`${j.title} ${TRADE_WORDS[j.trade]} ${j.city} ${CITIES[j.city][3]} ${j.company.name} ${j.description}`))))
      let list = user && profile ? jobs.map((j) => forWorker(db, j, user.id, profile)) : jobs
      if (query.saved && user) list = list.filter((j) => j.saved)
      if (query.sort === 'pay') list.sort((a, b) => b.payMax - a.payMax)
      else if (query.sort === 'start') list.sort((a, b) => a.start.localeCompare(b.start))
      else if (query.sort !== 'new' && profile) list.sort((a, b) => b.match!.score - a.match!.score)
      return { status: 200, body: { jobs: list, total } }
    }
    const single = /^\/jobs\/(\d+)$/.exec(r.path)
    if (r.method === 'GET' && single) {
      const row = db.get(`${JOB} WHERE j.id = ?`, Number(single[1]))
      const mine = row && user && (row.company_id === user.id || db.get(`SELECT 1 AS x FROM applications WHERE job_id = ? AND worker_id = ?`, row.id!, user.id))
      if (!row || (row.status !== 'open' && !mine)) throw new Fail(404, 'notfound')
      const job = toJob(row)
      return { status: 200, body: user?.role === 'worker' ? forWorker(db, job, user.id, workerProfile(db, user.id)) : job }
    }

    if (at === 'DELETE /account' && user) {
      const input = parse(z.object({ password: z.string().min(1, 'required') }), r.body)
      limit(db, `delete:${user.id}`, 5, date.getTime())
      if (!(await checkPassword(input.password, db.get<{ password: string }>(`SELECT password FROM users WHERE id = ?`, user.id)!.password))) throw new Fail(422, 'invalid', { password: 'wrong' })
      db.run(`DELETE FROM users WHERE id = ?`, user.id)
      return { status: 200, body: { ok: true }, session: null }
    }

    for (const [method, pattern, role, handler] of routes) {
      const found = new RegExp(`^${pattern.replace(':id', '(\\d{1,12})')}$`).exec(r.path)
      if (method !== r.method || !found) continue
      if (!user) throw new Fail(401, 'signin')
      if (role !== 'any' && user.role !== role) throw new Fail(403, 'role')
      return { status: 200, body: await handler({ db, user, id: Number(found[1] ?? 0), query, body: r.body, now, today, options }) }
    }
    throw new Fail(r.path === '/account' && !user ? 401 : 404, 'notfound')
  }

  return async function handle(request: Request): Promise<Response> {
    try { return await route(request) } catch (error) {
      if (error instanceof Fail) return { status: error.status, body: { error: error.code, ...(error.fields ? { fields: error.fields } : {}) } }
      throw error
    }
  }
}
export type Api = ReturnType<typeof createApi>
