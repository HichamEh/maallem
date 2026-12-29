import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CERTS, CONTRACTS, MIN_DAY, TRADES, type City, type Trade } from '../../core/catalog'
import type { Job } from '../../core/types'
import { errorText, useApp, useLoad, useTitle } from '../app'
import { ApiError, call } from '../client'
import { CityOptions, Field, Loading, Problem } from '../ui/parts'
import { JobView } from './Jobs'

const EMPTY = { title: '', trade: '', city: '', contract: 'permanent', payMin: '', payMax: '', start: '', positions: '1', years: '0', housing: false, transport: false, description: '', certs: ['safety'] as string[], declared: false }

export default function JobForm() {
  const { id } = useParams(), { t, me, say } = useApp(), go = useNavigate(), form = useRef<HTMLFormElement>(null)
  const old = useLoad(async () => (id ? call<Job>('GET', `/jobs/${id}`) : null), [id])
  const [v, setV] = useState(EMPTY), [error, setError] = useState<unknown>(), [busy, setBusy] = useState(false)
  useEffect(() => { const j = old.data; if (j) setV({ title: j.title, trade: j.trade, city: j.city, contract: j.contract, payMin: String(j.payMin), payMax: String(j.payMax), start: j.start, positions: String(j.positions), years: String(j.years), housing: j.housing, transport: j.transport, description: j.description, certs: j.certs, declared: true }) }, [old.data])
  useTitle(id ? t.editJob : t.postJob)
  const fields = error instanceof ApiError ? error.fields : {}
  if (old.error) return <Problem error={old.error} />
  if (id && !old.data) return <Loading />
  const number = (x: string) => (x.trim() === '' ? null : Number(x))
  const body = { ...v, payMin: number(v.payMin), payMax: number(v.payMax), positions: number(v.positions), years: number(v.years) }
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(undefined)
    try { const r = await call<{ id: number }>(id ? 'PUT' : 'POST', id ? `/jobs/${id}` : '/jobs', body); say(t.savedOk); go(`/company/jobs/${r.id}`) } catch (x) {
      setError(x)
      // The first wrong field gets the focus.
      setTimeout(() => form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus())
    } finally { setBusy(false) }
  }
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => { setV({ ...v, [k]: e.target.value }); if (error instanceof ApiError) setError(error.without(k)) }
  const input = (k: 'title' | 'payMin' | 'payMax' | 'start' | 'positions' | 'years', label: string, props: object = {}, hint?: string) => <Field label={label} error={fields[k]} {...(hint ? { hint } : {})}>{(p) => <input {...p} {...props} value={v[k]} onChange={set(k)} />}</Field>
  const today = new Date().toISOString().slice(0, 10)
  const ready = v.title && v.trade && v.city && body.payMin && body.payMax && v.start
  return (
    <div className="page form"><h1>{id ? t.editJob : t.postJob}</h1><div className="split even">
      <form ref={form} noValidate onSubmit={(e) => void submit(e)}>
        {error !== undefined && (!(error instanceof ApiError) || error.code !== 'invalid' || Object.keys(fields).length > 0) && <p className="banner" role="alert">{errorText(t, error)}</p>}
        {input('title', t.jobTitle, { maxLength: 100, dir: 'auto' }, t.jobTitleHint)}
        <div className="two"><Field label={t.why.trade} error={fields.trade}>{(p) => <select {...p} value={v.trade} onChange={set('trade')}><option value="">{t.choose}</option>{TRADES.map((x) => <option key={x} value={x}>{t.trade[x]}</option>)}</select>}</Field>
          <Field label={t.city} error={fields.city}>{(p) => <select {...p} value={v.city} onChange={set('city')}><option value="">{t.choose}</option><CityOptions /></select>}</Field>
          {input('payMin', t.payFrom, { type: 'number', min: MIN_DAY, step: 'any', inputMode: 'decimal' })}{input('payMax', t.payTo, { type: 'number', min: MIN_DAY, step: 'any', inputMode: 'decimal' })}
          <Field label={t.contractType}>{(p) => <select {...p} value={v.contract} onChange={set('contract')}>{CONTRACTS.map((x) => <option key={x} value={x}>{t.contract[x]}</option>)}</select>}</Field>{input('start', t.startDate, { type: 'date', min: today })}
          {input('positions', t.positions, { type: 'number', min: 1, inputMode: 'numeric' })}{input('years', t.yearsNeeded, { type: 'number', min: 0, inputMode: 'numeric' })}</div>
        <fieldset><legend>{t.certsNeeded}</legend><div className="ticks">{CERTS.map((c) => <label className="tick" key={c}><input type="checkbox" checked={v.certs.includes(c)} onChange={(e) => setV({ ...v, certs: e.target.checked ? [...v.certs, c] : v.certs.filter((x) => x !== c) })} />{t.cert[c]}</label>)}</div></fieldset>
        <fieldset><legend>{t.extras}</legend><div className="ticks"><label className="tick"><input type="checkbox" checked={v.housing} onChange={(e) => setV({ ...v, housing: e.target.checked })} />{t.housingOffer}</label><label className="tick"><input type="checkbox" checked={v.transport} onChange={(e) => setV({ ...v, transport: e.target.checked })} />{t.transportOffer}</label></div></fieldset>
        <Field label={t.description} error={fields.description} hint={t.descriptionHint}>{(p) => <textarea {...p} rows={9} maxLength={4000} dir="auto" value={v.description} onChange={set('description')} />}</Field>
        <div className="field"><label className="tick"><input type="checkbox" checked={v.declared} aria-invalid={Boolean(fields.declared)} aria-describedby={fields.declared && 'declared-e'} onChange={(e) => { setV({ ...v, declared: e.target.checked }); if (error instanceof ApiError) setError(error.without('declared')) }} />{t.declare}</label>{fields.declared && <p className="wrong" id="declared-e">{t.field.declare}</p>}</div>
        <button className="button" disabled={busy}>{id ? t.saveChanges : t.publish}</button>
      </form>
      {ready && <aside className="preview"><h2>{t.preview}</h2><JobView job={{ id: 0, title: v.title, trade: v.trade as Trade, city: v.city as City, contract: v.contract as Job['contract'], payMin: body.payMin!, payMax: Math.max(body.payMin!, body.payMax!), start: v.start, positions: body.positions || 1, years: body.years || 0, housing: v.housing, transport: v.transport, description: v.description, status: 'open', created: new Date().toISOString(), certs: v.certs as Job['certs'], company: { id: 0, name: me?.company ?? '', city: v.city as City, size: '1-10', ice: '', about: '' } }} /></aside>}
    </div></div>
  )
}
