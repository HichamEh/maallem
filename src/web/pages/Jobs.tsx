import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { CONTRACTS, REGIONS, TRADES } from '../../core/catalog'
import type { Job } from '../../core/types'
import { errorText, useApp, useLoad, useTitle } from '../app'
import { call } from '../client'
import { CityOptions, Dialog, Field, JobFacts, Level, Loading, Problem, StatusTag, Why } from '../ui/parts'

export function JobView({ job, onChange }: { job: Job; onChange?: () => void }) {
  // Without actions this is a preview inside another page, which has its own main heading.
  const Title = onChange ? 'h1' : 'h2'
  const { t, f, me, say } = useApp()
  const [open, setOpen] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState<unknown>(), [busy, setBusy] = useState(false)
  const send = async () => {
    setBusy(true); setError(undefined)
    try { await call('POST', `/jobs/${job.id}/apply`, { message }); setOpen(false); say(t.applied); onChange?.() } catch (e) { setError(e) } finally { setBusy(false) }
  }
  const save = async () => { await call('PUT', `/jobs/${job.id}/saved`, { saved: !job.saved }).then(onChange, (e) => say(errorText(t, e))) }
  return (
    <article className="job">
      <header>
        <Title>{job.title}</Title><p>{job.company.name}</p>
        <p className="money"><strong>{f.pay(job.payMin, job.payMax)}</strong> {t.perDay}<small>{t.perMonth(f.month(job.payMin, job.payMax))}</small></p>
        <JobFacts job={job} />
        {job.invited && !job.applied && <p className="note">{t.invited}</p>}
        {onChange && <div className="row">
          {job.applied ? <><StatusTag status={job.applied.status} /><Link className="button" to={`/applications/${job.applied.id}`}>{t.viewApplication}</Link></>
            : job.status !== 'open' ? <p>{t.closedJob}</p> : me ? <button className="button" onClick={() => setOpen(true)}>{t.apply}</button> : <Link className="button" to={`/login?as=worker&next=/jobs/${job.id}`}>{t.signInToApply}</Link>}
          {me && <button className="button plain" aria-pressed={job.saved} onClick={() => void save()}>{job.saved ? t.unsave : t.save}</button>}
        </div>}
      </header>
      {job.match && <section className="fit"><Level score={job.match.score} large /><h2>{t.whyMatch}</h2><Why match={job.match} /><p className="hint">{t.fair}</p></section>}
      <section>{job.description.split(/\n+/).map((p, i) => <p key={i} dir="auto">{p}</p>)}</section>
      <dl><div><dt>{t.places}</dt><dd>{f.n(job.positions)}</dd></div><div><dt>{t.experience}</dt><dd>{t.years(job.years)}</dd></div><div><dt>{t.needs}</dt><dd>{job.certs.length ? job.certs.map((c) => t.cert[c]).join(t.comma) : t.none}</dd></div></dl>
      {onChange && <section><h2>{t.about}</h2><p><strong>{job.company.name}</strong>, {f.city(job.company.city)}, {t.people(f_size(job.company.size))}</p><p dir="auto">{job.company.about}</p>{job.company.ice && <p className="hint">{t.iceShown(job.company.ice)}</p>}<p className="hint">{t.cnssHelp}</p><p className="hint">{t.posted(f.ago(job.created))}</p></section>}
      {open && <Dialog title={t.applyTitle} onClose={() => setOpen(false)}>
        <p>{t.applyHelp}</p>{error !== undefined && <p className="banner" role="alert">{errorText(t, error)}</p>}
        <Field label={t.applyMessage} hint={t.applyHint} optional>{(p) => <textarea {...p} rows={6} maxLength={1500} dir="auto" value={message} onChange={(e) => setMessage(e.target.value)} />}</Field>
        <div className="row end"><button className="button plain" onClick={() => setOpen(false)}>{t.cancel}</button><button className="button" disabled={busy} onClick={() => void send()}>{t.send}</button></div>
      </Dialog>}
    </article>
  )
}
const f_size = (s: string) => `\u2066${s.replace('-', '\u2011')}\u2069`

export default function Jobs() {
  const { t, f, me } = useApp(), { id } = useParams(), [params, setParams] = useSearchParams()
  const get = (k: string) => params.get(k) ?? ''
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }) }
  const [q, setQ] = useState(get('q'))
  useEffect(() => setQ(params.get('q') ?? ''), [params])
  // Search follows typing after a short pause.
  useEffect(() => { if (q === get('q')) return; const timer = setTimeout(() => set('q', q), 250); return () => clearTimeout(timer) }, [q])
  const list = useLoad(() => call<{ jobs: Job[] }>('GET', '/jobs', undefined, Object.fromEntries(params)), [params.toString(), me?.id])
  const jobs = list.data?.jobs, shown = id ? Number(id) : jobs?.[0]?.id
  const one = useLoad(async () => (shown ? call<Job>('GET', `/jobs/${shown}`) : undefined), [shown, me?.id])
  useTitle(id && one.data ? one.data.title : t.jobs)
  const active = ['trade', 'region', 'contract', 'near', 'pay', 'housing', 'saved'].filter((k) => get(k)).length
  const select = (key: string, label: string, options: readonly string[], names: Record<string, string>) => <label className="pick"><span>{label}</span><select value={get(key)} onChange={(e) => set(key, e.target.value)}><option value="">{t.all}</option>{options.map((o) => <option key={o} value={o}>{names[o]}</option>)}</select></label>
  const suffix = params.toString() ? `?${params}` : ''
  return (
    <div className="browse" data-open={Boolean(id)}>
      <section className="list" aria-label={t.jobs}>
        <label className="searchbar"><span className="hidden">{t.search}</span><input type="search" placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} maxLength={80} /></label>
        <details className="filters" open={active > 0 || undefined}><summary>{t.filters}{active > 0 && <b className="count">{f.n(active)}</b>}</summary><div>
          {select('trade', t.why.trade, TRADES, t.trade)}{select('region', t.regionLabel, REGIONS, t.region)}{select('contract', t.contractType, CONTRACTS, t.contract)}
          <label className="pick"><span>{t.near}</span><select value={get('near')} onChange={(e) => set('near', e.target.value)}><option value="">{t.anywhere}</option><CityOptions /></select></label>
          {get('near') && <label className="pick"><span>{t.distance}</span><select value={get('km') || '50'} onChange={(e) => set('km', e.target.value)}>{[25, 50, 100, 200, 500].map((k) => <option key={k} value={k}>{t.km(f.n(k))}</option>)}</select></label>}
          <label className="pick"><span>{t.minPay}</span><select value={get('pay')} onChange={(e) => set('pay', e.target.value)}><option value="">{t.all}</option>{[150, 200, 250, 300, 400].map((x) => <option key={x} value={x}>{f.money(x)} {t.perDay}</option>)}</select></label>
          <label className="tick"><input type="checkbox" checked={Boolean(get('housing'))} onChange={(e) => set('housing', e.target.checked ? '1' : '')} />{t.housing}</label>
          {me && <label className="tick"><input type="checkbox" checked={Boolean(get('saved'))} onChange={(e) => set('saved', e.target.checked ? '1' : '')} />{t.onlySaved}</label>}
          {active > 0 && <button className="link" onClick={() => { const p = new URLSearchParams(); if (q) p.set('q', q); setParams(p, { replace: true }) }}>{t.clear}</button>}
        </div></details>
        <div className="row between"><p aria-live="polite">{jobs ? t.results(jobs.length) : '\u00a0'}</p>
          <label className="pick inline"><span>{t.sort}</span><select value={get('sort') || (me ? 'match' : 'new')} onChange={(e) => set('sort', e.target.value)}>{me && <option value="match">{t.sortMatch}</option>}<option value="new">{t.sortNew}</option><option value="pay">{t.sortPay}</option><option value="start">{t.sortStart}</option></select></label></div>
        {list.error ? <Problem error={list.error} /> : jobs?.length === 0 ? <div className="empty"><p>{t.noJobs}</p><p>{t.noJobsHelp}</p></div> : (
          <ul className="cards">{jobs?.map((j) => (
            <li key={j.id} data-on={j.id === shown}><Link to={`/jobs/${j.id}${suffix}`} aria-current={j.id === shown}><h2>{j.title}</h2><p>{j.company.name}, {f.city(j.city)}</p><p className="money"><strong>{f.pay(j.payMin, j.payMax)}</strong> {t.perDay}</p>
              <span className="row">{j.match && <Level score={j.match.score} />}{j.applied && <StatusTag status={j.applied.status} />}{j.saved && <span className="tag">{t.saved}</span>}{j.invited && !j.applied && <span className="tag" data-status="offer">{t.inviteDone}</span>}</span></Link></li>
          ))}</ul>)}
      </section>
      <section className="detail">{id && <Link className="back" to={`/jobs${suffix}`}>{t.back}</Link>}{one.error ? <Problem error={one.error} /> : one.data ? <JobView key={one.data.id} job={one.data} onChange={() => { void one.reload(); void list.reload() }} /> : !jobs && <Loading />}</section>
    </div>
  )
}
