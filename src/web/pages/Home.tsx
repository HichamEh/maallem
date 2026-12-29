import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Trade } from '../../core/catalog'
import type { Job } from '../../core/types'
import { useApp, useLoad, useTitle } from '../app'
import { call } from '../client'
import { Building } from '../ui/Building'
import { CityOptions, JobFacts } from '../ui/parts'

export default function Home() {
  const { t, f, me } = useApp(), go = useNavigate()
  const [q, setQ] = useState(''), [near, setNear] = useState('')
  const { data } = useLoad(() => call<{ jobs: Job[]; total: Partial<Record<Trade, number>> }>('GET', '/jobs', undefined, { sort: 'new' }), [])
  useTitle(t.hero)
  const search = (extra: Record<string, string> = {}) => go(`/jobs?${new URLSearchParams(Object.entries({ q, near, ...extra }).filter(([, v]) => v))}`)
  const total = Object.values(data?.total ?? {}).reduce((a, b) => a + b, 0)
  return (
    <>
      <section className="hero">
        <div className="pitch">
          <h1>{t.hero}</h1>
          <p>{t.heroText}</p>
          <form onSubmit={(e) => { e.preventDefault(); search() }} role="search">
            <label><span>{t.search}</span><input value={q} onChange={(e) => setQ(e.target.value)} maxLength={80} /></label>
            <label><span>{t.near}</span><select value={near} onChange={(e) => setNear(e.target.value)}><option value="">{t.anywhere}</option><CityOptions /></select></label>
            <button className="button">{t.find}</button>
          </form>
        </div>
        <Building total={data?.total ?? {}} onPick={(trade) => search({ trade })} />
      </section>
      <div className="tape"><p>{data ? t.openJobs(f.n(total)) : '\u00a0'}</p></div>
      <section className="newest">
        <h2>{t.newest}</h2>
        <ul>{data?.jobs.slice(0, 6).map((j) => <li key={j.id}><Link to={`/jobs/${j.id}`}><h3>{j.title}</h3><p>{j.company.name}</p><strong>{f.pay(j.payMin, j.payMax)} <small>{t.perHour}</small></strong></Link><JobFacts job={j} /></li>)}</ul>
        <Link className="button plain" to="/jobs">{t.seeAll}</Link>
      </section>
      {!me && <section className="sides">
        <div><h2>{t.forWorkers}</h2><ul><li>{t.w1}</li><li>{t.w2}</li><li>{t.w3}</li></ul><Link className="button" to="/login?as=worker">{t.workerDoor}</Link></div>
        <div><h2>{t.forCompanies}</h2><ul><li>{t.c1}</li><li>{t.c2}</li><li>{t.c3}</li></ul><Link className="button" to="/login?as=company">{t.companyDoor}</Link></div>
      </section>}
    </>
  )
}
