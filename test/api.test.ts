import { beforeEach, describe, expect, it } from 'vitest'
import { createApi, type Api } from '../src/core/api.ts'
import { MOVES, STATUSES, type Status } from '../src/core/catalog.ts'
import { match } from '../src/core/match.ts'
import { DEMO, fillSample } from '../src/core/sample.ts'
import type { Db } from '../src/core/db.ts'
import { createApp } from '../src/server/app.ts'
import { openDatabase } from '../src/server/sqlite.ts'

let db: Db, api: Api, now = new Date('2027-01-11T09:00:00Z')
const options = { now: () => now, passwordRounds: 1000 }
const JOB = { title: 'Mason, small house', trade: 'mason', city: 'Casablanca', contract: 'project', payMin: 220, payMax: 270, start: '2027-02-01', positions: 1, years: 2, housing: false, transport: false, description: 'You build the walls of a small house with one partner and a mixer.', certs: ['safety'], declared: true }

let number = 0
/** A signed-in person: remembers the session like a browser does. */
async function person(role: 'worker' | 'company', email: string, extra: object = {}) {
  const r = await api({ method: 'POST', path: '/register', body: { role, name: `Test ${role}`, email, password: 'a long password', city: 'Casablanca', ...(role === 'worker' ? { trade: 'mason', phone: `06 11 22 33 ${String(++number % 100).padStart(2, '0')}` } : { company: 'Test SARL', ice: '000000000000001' }), ...extra } })
  expect(r.status).toBe(201)
  const token = r.session!
  return async (method: string, path: string, body?: unknown, query?: Record<string, string>) => {
    const x = await api({ method, path, body, token, ...(query ? { query } : {}) })
    return { status: x.status, body: x.body as any }
  }
}
type Person = Awaited<ReturnType<typeof person>>
let worker: Person, company: Person, job: number
const apply = async (who = worker) => (await who('POST', `/jobs/${job}/apply`, { message: 'Hello' })).body.id as number
const move = (who: Person, id: number, status: Status) => who('POST', `/applications/${id}/status`, { status, ...(status === 'offer' ? { offer: { pay: 250, start: '2027-02-01' } } : {}) })

beforeEach(async () => {
  now = new Date('2027-01-11T09:00:00Z')
  number = 0
  db = openDatabase(':memory:')
  api = createApi(db, options)
  worker = await person('worker', 'w@test.dev')
  company = await person('company', 'c@test.dev')
  job = (await company('POST', '/jobs', JOB)).body.id
})

describe('accounts', () => {
  const login = (login: string, password: string, role = 'worker') => api({ method: 'POST', path: '/login', body: { login, password, role } })

  it('signs in, whatever the case of the email', async () => { expect((await login('W@Test.dev', 'a long password')).status).toBe(200) })
  it('signs in with a phone number, however it is written', async () => {
    for (const phone of ['0611223301', '06 11 22 33 01', '+212 6 11 22 33 01', '00212611223301', '06-11-22-33-01']) expect((await login(phone, 'a long password')).status, phone).toBe(200)
    expect((await login('0611223399', 'a long password')).body).toEqual({ error: 'login' })
    expect((await login('+33 6 11 22 33 01', 'a long password')).body).toEqual({ error: 'invalid', fields: { login: 'login' } })
  })
  it('counts wrong passwords for one phone together, in every way of writing it', async () => {
    for (let i = 0; i < 8; i++) await login(i % 2 ? '0611223301' : '+212 611 22 33 01', 'wrong password')
    expect((await login('06 11 22 33 01', 'a long password')).status).toBe(429)
  })
  it('does not need an email from a worker', async () => {
    const who = await person('worker', ''), again = await person('worker', '')
    expect((await who('GET', '/me')).body).toMatchObject({ email: null, phone: '+212611223302' })
    const p = (await again('GET', '/profile')).body
    expect((await again('PUT', '/profile', { ...p, phone: '0611223302' })).body.fields).toEqual({ phone: 'taken' })
    expect((await again('PUT', '/profile', { ...p, email: 'W@test.dev' })).body.fields).toEqual({ email: 'taken' })
  })
  it('asks a company for an ICE with 15 digits', async () => {
    const r = await api({ method: 'POST', path: '/register', body: { role: 'company', name: 'A', company: 'B', email: 'z@test.dev', password: 'a long password', city: 'Rabat', ice: '1234' } })
    expect((r.body as any).fields).toEqual({ ice: 'ice' })
  })
  it('gives the same answer for a wrong password and an unknown email', async () => {
    const a = await login('w@test.dev', 'wrong password'), b = await login('nobody@test.dev', 'wrong password')
    expect([a.status, a.body]).toEqual([b.status, b.body])
    expect(a.status).toBe(401)
  })
  it('sends people to the right login, but only after a correct password', async () => {
    expect((await login('c@test.dev', 'a long password')).body).toEqual({ error: 'usecompany' })
    expect((await login('c@test.dev', 'wrong password')).body).toEqual({ error: 'login' })
  })
  it('stops password guessing, then allows it again later', async () => {
    for (let i = 0; i < 8; i++) await login('w@test.dev', 'wrong password')
    expect((await login('w@test.dev', 'a long password')).status).toBe(429)
    now = new Date(now.getTime() + 16 * 60000)
    expect((await login('w@test.dev', 'a long password')).status).toBe(200)
  })
  it('stores neither passwords nor session tokens', async () => {
    const r = await login('w@test.dev', 'a long password')
    expect(JSON.stringify(db.all('SELECT * FROM users'))).not.toContain('a long password')
    expect(JSON.stringify(db.all('SELECT * FROM sessions'))).not.toContain(r.session!)
  })
  it('ends the session on logout and after 14 days', async () => {
    const token = (await login('w@test.dev', 'a long password')).session!
    await api({ method: 'POST', path: '/logout', token })
    expect((await api({ method: 'GET', path: '/me', token })).body).toBeNull()
    const second = (await login('w@test.dev', 'a long password')).session!
    now = new Date(now.getTime() + 15 * 86400000)
    expect((await api({ method: 'GET', path: '/me', token: second })).body).toBeNull()
  })
  it('explains what is wrong in a form', async () => {
    const r = await api({ method: 'POST', path: '/register', body: { role: 'worker', name: '', email: 'x', phone: '', password: 'short' } })
    expect(r.status).toBe(422)
    expect((r.body as any).fields).toMatchObject({ name: 'required', email: 'email', password: 'short', trade: 'required', phone: 'required' })
  })
  it('refuses a second account with the same email', async () => {
    const r = await api({ method: 'POST', path: '/register', body: { role: 'worker', name: 'B', email: 'W@test.dev', password: 'a long password', phone: '0755555555', trade: 'mason', city: 'Casablanca' } })
    expect((r.body as any).fields).toEqual({ email: 'taken' })
  })
  it('deletes an account and everything in it, with the password', async () => {
    await apply()
    expect((await worker('DELETE', '/account', { password: 'nope' })).status).toBe(422)
    expect((await worker('DELETE', '/account', { password: 'a long password' })).status).toBe(200)
    expect(db.all('SELECT * FROM applications')).toHaveLength(0)
    expect((await worker('GET', '/profile')).status).toBe(401)
  })
})

describe('permissions', () => {
  it('keeps each side in its own area', async () => {
    expect((await worker('POST', '/jobs', JOB)).status).toBe(403)
    expect((await worker('GET', '/workers')).status).toBe(403)
    expect((await company('POST', `/jobs/${job}/apply`, { message: '' })).status).toBe(403)
    expect((await api({ method: 'GET', path: '/applications' })).status).toBe(401)
  })
  it('hides applications, messages and jobs from other people', async () => {
    const id = await apply(), other = await person('company', 'o@test.dev'), stranger = await person('worker', 's@test.dev')
    for (const who of [other, stranger]) {
      expect((await who('GET', `/applications/${id}`)).status).toBe(404)
      expect((await who('GET', `/applications/${id}/messages`)).status).toBe(404)
      expect((await who('POST', `/applications/${id}/messages`, { body: 'hi' })).status).toBe(404)
    }
    expect((await other('PUT', `/jobs/${job}`, JOB)).status).toBe(404)
    expect((await other('GET', `/jobs/${job}/applications`)).status).toBe(404)
  })
  it('shares phone and email only from the interview step', async () => {
    const p = (await worker('GET', '/profile')).body
    await worker('PUT', '/profile', { ...p, phone: '07 12 34 56 78' })
    const id = await apply()
    const before = (await company('GET', `/applications/${id}`)).body
    expect(before.worker.profile.phone).toBe('')
    expect(before.worker.email).toBeUndefined()
    await move(company, id, 'interview')
    const after = (await company('GET', `/applications/${id}`)).body
    expect([after.worker.profile.phone, after.worker.email]).toEqual(['+212712345678', 'w@test.dev'])
  })
  it('leaves hidden workers out of the search, and never shows phones there', async () => {
    const list = (await company('GET', '/workers')).body
    expect(list).toHaveLength(1)
    expect(JSON.stringify(list)).not.toMatch(/phone|email/)
    const p = (await worker('GET', '/profile')).body
    await worker('PUT', '/profile', { ...p, visible: false })
    expect((await company('GET', '/workers')).body).toHaveLength(0)
  })
})

describe('applying', () => {
  it('goes from sent to hired and closes a full job', async () => {
    const id = await apply()
    expect((await company('GET', `/applications/${id}`)).body.status).toBe('viewed')
    for (const s of ['shortlisted', 'offer'] as const) expect((await move(company, id, s)).status).toBe(200)
    const done = await move(worker, id, 'hired')
    expect(done.body.steps.map((s: any) => s.status)).toEqual(['sent', 'viewed', 'shortlisted', 'offer', 'hired'])
    expect((await company('GET', '/my/jobs')).body[0]).toMatchObject({ status: 'closed', hired: 1 })
    expect((await company('GET', '/alerts')).body.map((a: any) => a.kind)).toEqual(['filled', 'status', 'applied'])
  })
  it('accepts only the moves in the rules, for every step and both sides', async () => {
    const id = await apply()
    for (const [name, who] of [['company', company], ['worker', worker]] as const) for (const from of STATUSES) for (const to of STATUSES) {
      db.run('UPDATE applications SET status = ? WHERE id = ?', from, id)
      db.run(`UPDATE jobs SET status = 'open' WHERE id = ?`, job)
      expect((await move(who, id, to)).status, `${name}: ${from} to ${to}`).toBe(MOVES[name][from]?.includes(to) ? 200 : 409)
    }
  })
  it('refuses a second application and a closed job', async () => {
    await apply()
    expect((await worker('POST', `/jobs/${job}/apply`, { message: '' })).body.error).toBe('applied')
    await company('PUT', `/jobs/${job}/status`, { status: 'paused' })
    const other = await person('worker', 'x@test.dev')
    expect((await other('POST', `/jobs/${job}/apply`, { message: '' })).body.error).toBe('closed')
  })
  it('does not hire more people than there are places', async () => {
    const second = await person('worker', 'b@test.dev'), a = await apply(), b = await apply(second)
    for (const id of [a, b]) { await move(company, id, 'shortlisted'); await move(company, id, 'offer') }
    expect((await move(worker, a, 'hired')).status).toBe(200)
    expect((await move(second, b, 'hired')).body.error).toBe('full')
  })
  it('counts unread messages until the other side opens them', async () => {
    const id = await apply()
    await company('POST', `/applications/${id}/messages`, { body: 'Can you call?' })
    expect((await worker('GET', '/me')).body.unread).toBe(1)
    await worker('GET', `/applications/${id}/messages`)
    expect((await worker('GET', '/me')).body.unread).toBe(0)
  })
  it('needs pay and a date that is not in the past for an offer', async () => {
    const id = await apply()
    await move(company, id, 'shortlisted')
    expect((await company('POST', `/applications/${id}/status`, { status: 'offer' })).status).toBe(422)
    expect((await company('POST', `/applications/${id}/status`, { status: 'offer', offer: { pay: 250, start: '2026-01-01' } })).status).toBe(422)
  })
})

describe('jobs', () => {
  it('checks the form', async () => {
    const r = await company('POST', '/jobs', { ...JOB, title: ' ', payMin: 400, start: '2026-12-01', description: 'short' })
    expect(r.body.fields).toMatchObject({ title: 'required', description: 'short' })
    expect((await company('POST', '/jobs', { ...JOB, payMin: 400 })).body.fields).toEqual({ payMax: 'order' })
    expect((await company('POST', '/jobs', { ...JOB, start: '2026-12-01' })).body.fields).toEqual({ start: 'past' })
  })
  it('refuses pay under the legal minimum, in a job and in an offer', async () => {
    expect((await company('POST', '/jobs', { ...JOB, payMin: 143.35 })).body.fields).toEqual({ payMin: 'pay' })
    expect((await company('POST', '/jobs', { ...JOB, payMin: 143.36 })).status).toBe(200)
    const id = await apply()
    await move(company, id, 'shortlisted')
    expect((await company('POST', `/applications/${id}/status`, { status: 'offer', offer: { pay: 100, start: '2027-02-01' } })).body.fields).toEqual({ 'offer.pay': 'pay' })
  })
  it('needs the CNSS promise', async () => { for (const declared of [false, undefined]) expect((await company('POST', '/jobs', { ...JOB, declared })).body.fields).toEqual({ declared: 'declare' }) })
  it('finds jobs by word, distance, pay and housing', async () => {
    const rabat = (await company('POST', '/jobs', { ...JOB, title: 'Night painter', trade: 'painter', city: 'Rabat', payMax: 400, housing: true })).body.id
    const find = async (query: Record<string, string>) => (await api({ method: 'GET', path: '/jobs', query })).body as any
    const ids = async (q: Record<string, string>) => (await find(q)).jobs.map((j: any) => j.id)
    expect(await ids({ q: 'night PAINTER' })).toEqual([rabat])
    expect(await ids({ near: 'Settat', km: '100' })).toEqual([job])
    expect(await ids({ region: 'RSK' })).toEqual([rabat])
    expect(await ids({ pay: '300' })).toEqual([rabat])
    expect(await ids({ housing: '1' })).toEqual([rabat])
    expect((await find({ trade: 'mason' })).total).toEqual({ mason: 1, painter: 1 })
    expect(await ids({ q: `' OR 1=1 --` })).toEqual([])
  })
  it('understands Darija, Arabic and words without accents', async () => {
    await company('POST', '/jobs', { ...JOB, trade: 'plasterer', city: 'Fès', title: 'Arches' })
    const titles = async (q: string) => ((await api({ method: 'GET', path: '/jobs', query: { q } })).body as any).jobs.map((j: any) => j.title)
    for (const q of ['gebbas', 'جباس', 'الجبّاس', 'platrier', 'fes', 'فاس']) expect(await titles(q), q).toEqual(['Arches'])
    for (const q of ['macon', 'بناء', 'الدار البيضاء']) expect(await titles(q), q).toEqual([JOB.title])
  })
  it('hides a closed job, except from people who are part of it', async () => {
    await apply()
    await company('PUT', `/jobs/${job}/status`, { status: 'closed' })
    expect((await api({ method: 'GET', path: `/jobs/${job}` })).status).toBe(404)
    expect((await worker('GET', `/jobs/${job}`)).status).toBe(200)
    expect((await company('GET', `/jobs/${job}`)).status).toBe(200)
  })
})

describe('match score', () => {
  const needs = { trade: 'formwork', city: 'Casablanca', certs: ['safety', 'height'], years: 4, start: '2027-03-01' } as const
  const has = { trade: 'formwork', city: 'Casablanca', radius: 50, years: 5, available: '2027-02-01', certs: [{ code: 'safety', expires: null }, { code: 'height', expires: '2028-01-01' }] } as const
  const score = (change: object) => match({ ...needs, certs: [...needs.certs] }, { ...has, certs: [...has.certs], ...change } as never)

  it('gives 100 to a perfect fit', () => expect(score({}).score).toBe(100))
  it('does not count a certificate that ends before the first day', () => {
    const m = score({ certs: [{ code: 'safety', expires: null }, { code: 'height', expires: '2027-02-20' }] })
    expect(m.reasons.find((r) => r.key === 'certs')).toMatchObject({ points: 13, expired: ['height'], missing: [] })
  })
  it('gives part of the points to a related trade', () => { expect(score({ trade: 'carpenter' }).score).toBe(78); expect(score({ trade: 'painter' }).score).toBe(60) })
  it('loses points outside the travel radius', () => expect(score({ city: 'Dakhla' }).reasons.find((r) => r.key === 'distance')!.points).toBe(0))
  it('always stays between 0 and 100', () => { const m = score({ trade: null, city: null, years: 0, available: '2030-01-01', certs: [] }); expect(m.score).toBe(0) })
})

describe('over HTTP', () => {
  it('uses a protected cookie and blocks other websites', async () => {
    await fillSample(db, now, 1000)
    const server = createApp(api).listen(0)
    const base = `http://localhost:${(server.address() as { port: number }).port}`
    const send = (headers: object) => fetch(`${base}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ login: DEMO.worker, password: DEMO.password, role: 'worker' }) })
    try {
      const ok = await send({ origin: base })
      const cookie = ok.headers.get('set-cookie')!
      expect(cookie).toMatch(/HttpOnly/)
      expect(cookie).toMatch(/SameSite=Lax/)
      expect(ok.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
      const mine = await fetch(`${base}/api/applications`, { headers: { cookie: cookie.split(';')[0]! } })
      expect(await mine.json()).toHaveLength(2)
      expect((await send({ origin: 'https://evil.example' })).status).toBe(403)
      expect((await fetch(`${base}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' })).status).toBe(400)
    } finally { server.close() }
  })
})
