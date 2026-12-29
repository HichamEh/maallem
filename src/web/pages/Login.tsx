import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { TRADES } from '../../core/catalog'
import { DEMO } from '../../core/sample'
import type { Role } from '../../core/types'
import { errorText, useApp, useTitle } from '../app'
import { ApiError, call, IS_DEMO } from '../client'
import { CityOptions, Field } from '../ui/parts'

export const enterDemo = (role: Role) => call('POST', '/login', { login: DEMO[role], password: DEMO.password, role })

export default function Login({ mode }: { mode: 'login' | 'join' }) {
  const { t, refresh } = useApp(), go = useNavigate(), [params, setParams] = useSearchParams()
  const role: Role = params.get('as') === 'company' ? 'company' : 'worker'
  const [v, setV] = useState({ name: '', login: '', phone: '', ice: '', email: '', password: '', trade: '', city: '', company: '' })
  const [error, setError] = useState<unknown>(), [busy, setBusy] = useState(false), [show, setShow] = useState(false)
  const fields = error instanceof ApiError ? error.fields : {}
  useTitle(mode === 'login' ? t.signIn : t.join)
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => { setV({ ...v, [k]: e.target.value }); if (error instanceof ApiError) setError(error.code === 'invalid' && Object.keys(error.fields).some((x) => x !== k) ? error.without(k) : undefined) }
  const door = (as: Role) => { setError(undefined); const p = new URLSearchParams(params); p.set('as', as); p.delete('next'); setParams(p, { replace: true }) }
  const next = params.get('next')
  const done = async (as: Role) => {
    await refresh()
    // Only paths of this site are followed after login.
    go(next && /^\/(?!\/)/.test(next) ? next : mode === 'join' ? '/profile' : as === 'worker' ? '/jobs' : '/company')
  }
  const enter = async (work: () => Promise<unknown>, as: Role) => { setBusy(true); setError(undefined); try { await work(); await done(as) } catch (x) { setError(x) } finally { setBusy(false) } }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const { name, login, phone, ice, email, password, trade, city, company } = v
    void enter(() => mode === 'login' ? call('POST', '/login', { login, password, role }) : call('POST', '/register', { role, name, email, password, city, ...(role === 'worker' ? { trade, phone } : { company, ice }) }), role)
  }
  return (
    <div className="gate" data-role={role}>
      <h1>{mode === 'login' ? t.loginTitle : t.join}</h1>
      <div className="doors" role="radiogroup" aria-label={t.loginTitle}>
        {(['worker', 'company'] as const).map((r) => (
          <label key={r} data-door={r}><input type="radio" name="door" checked={role === r} onChange={() => door(r)} />
            <svg viewBox="0 0 120 80" aria-hidden="true">{r === 'worker'
              ? <g stroke="#10292e" strokeWidth="4" strokeLinejoin="round"><path d="M26 56a34 34 0 0 1 68 0Z" fill="#ff6a2b" /><path d="M52 24V12h16v12M52 24v14M68 24v14" fill="none" /><path d="M14 56h92v9H14Z" fill="#fff" /></g>
              : <g stroke="#10292e" strokeWidth="4" strokeLinejoin="round"><path d="M22 16h76v52H22Z" fill="#fff" /><path d="M22 16h76v10H22Z" fill="#2e7f88" /><path d="M34 56V40h14v16M60 56V34h14v22M34 56h48" fill="none" /></g>}</svg>
            <span><strong>{t[r]}</strong>{r === 'worker' ? t.workerDoor : t.companyDoor}</span></label>
        ))}
      </div>
      <form onSubmit={submit} noValidate>
        {error !== undefined && <p className="banner" role="alert">{errorText(t, error)}</p>}
        {mode === 'join' && role === 'company' && <Field label={t.companyName} error={fields.company}>{(p) => <input {...p} value={v.company} onChange={set('company')} autoComplete="organization" />}</Field>}
        {mode === 'join' && role === 'company' && <Field label={t.ice} error={fields.ice} hint={t.iceHint}>{(p) => <input {...p} value={v.ice} onChange={set('ice')} inputMode="numeric" maxLength={20} dir="ltr" />}</Field>}
        {mode === 'join' && <Field label={t.name} error={fields.name}>{(p) => <input {...p} value={v.name} onChange={set('name')} autoComplete="name" />}</Field>}
        {mode === 'login' ? <Field label={t.phoneOrEmail} error={fields.login}>{(p) => <input {...p} value={v.login} onChange={set('login')} autoComplete="username" autoCapitalize="none" spellCheck={false} dir="ltr" />}</Field>
          : <>{role === 'worker' && <Field label={t.phone} error={fields.phone}>{(p) => <input {...p} type="tel" value={v.phone} onChange={set('phone')} autoComplete="tel" placeholder="06 12 34 56 78" dir="ltr" />}</Field>}
        <Field label={t.email} error={fields.email} optional={role === 'worker'}>{(p) => <input {...p} type="email" value={v.email} onChange={set('email')} autoComplete="email" dir="ltr" />}</Field></>}
        <Field label={t.password} error={fields.password} {...(mode === 'join' ? { hint: t.passwordHelp } : {})}>{(p) => <span className="secret"><input {...p} type={show ? 'text' : 'password'} value={v.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} dir="ltr" /><button type="button" className="link" aria-pressed={show} onClick={() => setShow(!show)}>{show ? t.hide : t.show}</button></span>}</Field>
        {mode === 'join' && <div className="two">
          {role === 'worker' && <Field label={t.yourTrade} error={fields.trade}>{(p) => <select {...p} value={v.trade} onChange={set('trade')}><option value="">{t.choose}</option>{TRADES.map((x) => <option key={x} value={x}>{t.trade[x]}</option>)}</select>}</Field>}
          <Field label={t.city} error={fields.city}>{(p) => <select {...p} value={v.city} onChange={set('city')}><option value="">{t.choose}</option><CityOptions /></select>}</Field></div>}
        <button className="button wide" disabled={busy}>{mode === 'login' ? t.signIn : t.join}</button>
        <p className="swap">{mode === 'login' ? t.noAccount : t.haveAccount} <Link to={`/${mode === 'login' ? 'join' : 'login'}?as=${role}`}>{mode === 'login' ? t.join : t.signIn}</Link></p>
      </form>
      {IS_DEMO && <div className="try"><h2>{t.tryDemo}</h2><button className="button plain" disabled={busy} onClick={() => void enter(() => enterDemo('worker'), 'worker')}>{t.demoWorker}</button><button className="button plain" disabled={busy} onClick={() => void enter(() => enterDemo('company'), 'company')}>{t.demoCompany}</button></div>}
    </div>
  )
}
