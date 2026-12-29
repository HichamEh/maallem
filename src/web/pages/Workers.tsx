import { useSearchParams } from 'react-router-dom'
import { CERTS, TRADES } from '../../core/catalog'
import type { Job, WorkerCard } from '../../core/types'
import { errorText, useApp, useLoad, useTitle } from '../app'
import { call } from '../client'
import { Level, Loading, Problem, Why } from '../ui/parts'
import { CertList } from '../ui/People'

export default function Workers() {
  const { t, f, say } = useApp(), [params, setParams] = useSearchParams()
  const jobs = useLoad(() => call<Job[]>('GET', '/my/jobs'), [])
  const { data, error, reload } = useLoad(() => call<WorkerCard[]>('GET', '/workers', undefined, Object.fromEntries(params)), [params.toString()])
  useTitle(t.findTitle)
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }) }
  const job = params.get('job') ?? '', today = new Date().toISOString().slice(0, 10)
  const invite = async (worker: number) => { await call('POST', `/jobs/${job}/invite`, { worker }).catch((e) => say(errorText(t, e))); void reload() }
  if (error) return <Problem error={error} />
  return (
    <div className="page"><h1>{t.findTitle}</h1>
      <div className="bar"><label className="pick"><span>{t.fitFor}</span><select value={job} onChange={(e) => set('job', e.target.value)}><option value="">{t.noJobChosen}</option>{jobs.data?.filter((j) => j.status === 'open').map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>
        <label className="pick"><span>{t.why.trade}</span><select value={params.get('trade') ?? ''} onChange={(e) => set('trade', e.target.value)}><option value="">{t.all}</option>{TRADES.map((x) => <option key={x} value={x}>{t.trade[x]}</option>)}</select></label>
        <label className="pick"><span>{t.certificate}</span><select value={params.get('cert') ?? ''} onChange={(e) => set('cert', e.target.value)}><option value="">{t.all}</option>{CERTS.map((x) => <option key={x} value={x}>{t.cert[x]}</option>)}</select></label></div>
      {!job && <p className="note">{t.chooseJob}</p>}
      {!data ? <Loading /> : data.length === 0 ? <div className="empty"><p>{t.noWorkers}</p></div> : <ul className="people">{data.map((w) => (
        <li key={w.id}><header><div><h2>{w.name}</h2><p>{t.trade[w.profile.trade!]}, {t.years(w.profile.years)}, {w.profile.city && f.city(w.profile.city)}</p></div>{w.match && <Level score={w.match.score} />}</header>
          <p dir="auto">{w.profile.about}</p>
          <p className="hint">{[t.travels(f.n(w.profile.radius)), w.profile.available && w.profile.available > today ? t.free(f.day(w.profile.available)) : '', w.profile.rate ? t.wants(f.money(w.profile.rate)) : ''].filter(Boolean).join('. ')}</p>
          <CertList certs={w.profile.certs} />
          {w.match && <details><summary>{t.whyMatch}</summary><Why match={w.match} /></details>}
          {job && (w.applied ? <span className="tag">{t.alreadyApplied}</span> : <button className="button small" disabled={w.invited} onClick={() => void invite(w.id)}>{w.invited ? t.inviteDone : t.invite}</button>)}</li>))}</ul>}
    </div>
  )
}
