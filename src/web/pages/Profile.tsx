import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CERTS, MIN_DAY, showPhone, TRADES } from '../../core/catalog'
import type { CompanyProfile, WorkerProfile } from '../../core/types'
import { errorText, useApp, useLoad, useTitle } from '../app'
import { ApiError, call } from '../client'
import { CityOptions, Dialog, Field, Loading, Problem } from '../ui/parts'
import { certState } from '../ui/People'

type Worker = WorkerProfile & { name: string; email: string }
const SIZES = ['1-10', '11-50', '51-250', '250+']

function useForm<T>(path: string, prepare = (d: T) => d) {
  const { say, t, refresh } = useApp(), { data, error: failed } = useLoad(() => call<T>('GET', path), [path])
  const [v, setV] = useState<T>(), [error, setError] = useState<unknown>(), [busy, setBusy] = useState(false)
  useEffect(() => setV(data && prepare(data)), [data])
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(undefined); try { await call('PUT', path, v); say(t.savedOk); void refresh() } catch (x) { setError(x) } finally { setBusy(false) } }
  return { v, setV, save, busy, failed, error, fields: error instanceof ApiError ? error.fields : {} }
}
const number = (x: string) => (x === '' ? null : Number(x))

function WorkerForm() {
  const { t, f } = useApp(), { v, setV, save, busy, failed, error, fields } = useForm<Worker>('/profile', (d) => ({ ...d, phone: showPhone(d.phone) }))
  if (failed) return <Problem error={failed} />
  if (!v) return <Loading />
  const set = (change: Partial<Worker>) => setV({ ...v, ...change })
  const done = [v.trade, v.city, v.years > 0, v.rate, v.available, v.phone, v.about.length > 30, v.certs.length, v.past.length].filter(Boolean).length
  const percent = Math.round((done / 9) * 100)
  const past = (i: number, change: object) => set({ past: v.past.map((p, k) => (k === i ? { ...p, ...change } : p)) })
  return (
    <form noValidate onSubmit={(e) => void save(e)}>
      <div className="meter"><i style={{ inlineSize: `${percent}%` }} /></div><p>{t.complete(percent)}{percent < 100 && `. ${t.completeProfile}`}</p>
      {error !== undefined && <p className="banner" role="alert">{errorText(t, error)}</p>}
      <fieldset><legend>{t.basics}</legend><div className="two">
        <Field label={t.name} error={fields.name}>{(p) => <input {...p} value={v.name} autoComplete="name" onChange={(e) => set({ name: e.target.value })} />}</Field>
        <Field label={t.phone} error={fields.phone}>{(p) => <input {...p} type="tel" dir="ltr" autoComplete="tel" value={v.phone} onChange={(e) => set({ phone: e.target.value })} />}</Field>
        <Field label={t.email} error={fields.email} optional>{(p) => <input {...p} type="email" dir="ltr" autoComplete="email" value={v.email} onChange={(e) => set({ email: e.target.value })} />}</Field>
        <Field label={t.yourTrade} error={fields.trade}>{(p) => <select {...p} value={v.trade ?? ''} onChange={(e) => set({ trade: e.target.value as Worker['trade'] })}>{TRADES.map((x) => <option key={x} value={x}>{t.trade[x]}</option>)}</select>}</Field>
        <Field label={t.yearsWorked} error={fields.years}>{(p) => <input {...p} type="number" min="0" max="60" inputMode="numeric" value={v.years ?? ''} onChange={(e) => set({ years: number(e.target.value) as number })} />}</Field>
        <Field label={t.city} error={fields.city}>{(p) => <select {...p} value={v.city ?? ''} onChange={(e) => set({ city: e.target.value as Worker['city'] })}><CityOptions /></select>}</Field>
        <Field label={t.radius} error={fields.radius}>{(p) => <select {...p} value={v.radius} onChange={(e) => set({ radius: Number(e.target.value) })}>{[...new Set([25, 50, 100, 200, 500, 2000, v.radius])].sort((a, b) => a - b).map((k) => <option key={k} value={k}>{t.km(f.n(k))}</option>)}</select>}</Field>
        <Field label={t.rate} error={fields.rate} optional>{(p) => <input {...p} type="number" min={MIN_DAY} step="any" inputMode="decimal" value={v.rate ?? ''} onChange={(e) => set({ rate: number(e.target.value) })} />}</Field>
        <Field label={t.available} error={fields.available} optional>{(p) => <input {...p} type="date" value={v.available ?? ''} onChange={(e) => set({ available: e.target.value || null })} />}</Field></div>
        <Field label={t.aboutYou} error={fields.about} hint={t.aboutHint} optional>{(p) => <textarea {...p} rows={4} maxLength={800} dir="auto" value={v.about} onChange={(e) => set({ about: e.target.value })} />}</Field>
        <label className="tick"><input type="checkbox" checked={v.visible} onChange={(e) => set({ visible: e.target.checked })} />{t.visible}</label></fieldset>
      <fieldset><legend>{t.certsTitle}</legend><p className="hint">{t.certsHelp}</p><ul className="held">{CERTS.map((code) => {
        const held = v.certs.find((c) => c.code === code), s = held && certState(held)
        return <li key={code} data-state={s}><label className="tick"><input type="checkbox" checked={Boolean(held)} onChange={(e) => set({ certs: e.target.checked ? [...v.certs, { code, expires: null }] : v.certs.filter((c) => c.code !== code) })} />{t.cert[code]}</label>{held && <label className="pick inline"><span>{t.ends}</span><input type="date" value={held.expires ?? ''} onChange={(e) => set({ certs: v.certs.map((c) => (c.code === code ? { ...c, expires: e.target.value || null } : c)) })} /></label>}{s && s !== 'ok' && <strong>{s === 'expired' ? t.expired : t.endsSoon}</strong>}</li>
      })}</ul></fieldset>
      <fieldset><legend>{t.pastTitle}</legend>{v.past.map((p, i) => <div className="job-row" key={i}>
        <Field label={t.role} error={fields[`past.${i}.title`]}>{(x) => <input {...x} dir="auto" value={p.title} onChange={(e) => past(i, { title: e.target.value })} />}</Field><Field label={t.company} error={fields[`past.${i}.company`]}>{(x) => <input {...x} dir="auto" value={p.company} onChange={(e) => past(i, { company: e.target.value })} />}</Field>
        <Field label={t.from} error={fields[`past.${i}.from`]}>{(x) => <input {...x} type="month" placeholder="2026-05" value={p.from} onChange={(e) => past(i, { from: e.target.value })} />}</Field><Field label={t.to} error={fields[`past.${i}.to`]} hint={t.now}>{(x) => <input {...x} type="month" placeholder="2026-12" value={p.to ?? ''} onChange={(e) => past(i, { to: e.target.value || null })} />}</Field>
        <button type="button" className="link danger" onClick={() => set({ past: v.past.filter((_, k) => k !== i) })}>{t.remove}</button></div>)}
        <button type="button" className="button plain" onClick={() => set({ past: [...v.past, { title: '', company: '', from: '', to: null }] })}>{t.addPast}</button></fieldset>
      <button className="button" disabled={busy}>{t.saveChanges}</button>
    </form>
  )
}

function CompanyForm() {
  const { t } = useApp(), { v, setV, save, busy, failed, error, fields } = useForm<CompanyProfile & { name: string }>('/company')
  if (failed) return <Problem error={failed} />
  if (!v) return <Loading />
  return <form noValidate onSubmit={(e) => void save(e)}>{error !== undefined && <p className="banner" role="alert">{errorText(t, error)}</p>}<div className="two">
    <Field label={t.companyName} error={fields.company}>{(p) => <input {...p} value={v.company} onChange={(e) => setV({ ...v, company: e.target.value })} />}</Field><Field label={t.yourName} error={fields.name}>{(p) => <input {...p} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}</Field>
    <Field label={t.city} error={fields.city}>{(p) => <select {...p} value={v.city} onChange={(e) => setV({ ...v, city: e.target.value as CompanyProfile['city'] })}><CityOptions /></select>}</Field><Field label={t.size}>{(p) => <select {...p} value={v.size} onChange={(e) => setV({ ...v, size: e.target.value })}>{SIZES.map((s) => <option key={s}>{s}</option>)}</select>}</Field>
    <Field label={t.ice} error={fields.ice} hint={t.iceHint}>{(p) => <input {...p} dir="ltr" inputMode="numeric" maxLength={20} value={v.ice} onChange={(e) => setV({ ...v, ice: e.target.value })} />}</Field></div>
    <Field label={t.aboutCompany} error={fields.about} optional>{(p) => <textarea {...p} rows={5} maxLength={800} dir="auto" value={v.about} onChange={(e) => setV({ ...v, about: e.target.value })} />}</Field><button className="button" disabled={busy}>{t.saveChanges}</button></form>
}

export default function Profile() {
  const { t, me, say, refresh } = useApp(), go = useNavigate()
  const [ask, setAsk] = useState(false), [password, setPassword] = useState(''), [error, setError] = useState<unknown>()
  useTitle(t.profile)
  const download = async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await call('GET', '/account/data'), null, 2)], { type: 'application/json' }))
    Object.assign(document.createElement('a'), { href: url, download: 'maallem-data.json' }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const remove = async (e: FormEvent) => { e.preventDefault(); try { await call('DELETE', '/account', { password }); await refresh(); say(t.deleted); go('/') } catch (x) { setError(x) } }
  return (
    <div className="page form narrow"><h1>{me?.role === 'worker' ? t.profileTitle : t.companyProfile}</h1>{me?.role === 'worker' ? <WorkerForm /> : <CompanyForm />}
      <section className="account"><h2>{t.account}</h2><p dir="ltr">{[me?.phone && showPhone(me.phone), me?.email].filter(Boolean).join(t.comma)}</p><div className="row"><button className="button plain" onClick={() => void download()}>{t.exportData}</button><button className="link danger" onClick={() => setAsk(true)}>{t.deleteAccount}</button></div></section>
      {ask && <Dialog title={t.deleteAccount} onClose={() => setAsk(false)}><form noValidate onSubmit={(e) => void remove(e)}><p>{t.deleteHelp}</p><Field label={t.deleteConfirm} error={error instanceof ApiError ? error.fields.password ?? (error.code === 'invalid' ? undefined : 'invalid') : undefined}>{(p) => <input {...p} type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field><div className="row end"><button type="button" className="button plain" onClick={() => setAsk(false)}>{t.cancel}</button><button className="button danger">{t.deleteAccount}</button></div></form></Dialog>}
    </div>
  )
}
