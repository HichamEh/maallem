import { Link } from 'react-router-dom'
import type { Job } from '../../core/types'
import { errorText, useApp, useLoad, useTitle } from '../app'
import { call } from '../client'
import { Loading, Problem } from '../ui/parts'

export default function MyJobs() {
  const { t, f, me, say } = useApp()
  const { data, error, reload } = useLoad(() => call<Job[]>('GET', '/my/jobs'), [me?.alerts])
  useTitle(t.myJobs)
  if (error) return <Problem error={error} />
  if (!data) return <Loading />
  const set = async (j: Job, status: Job['status']) => { await call('PUT', `/jobs/${j.id}/status`, { status }).catch((e) => say(errorText(t, e))); void reload() }
  return (
    <div className="page"><div className="row between"><h1>{me?.company}</h1><Link className="button" to="/company/new">{t.postJob}</Link></div>
      {data.length === 0 ? <div className="empty"><p>{t.noCompanyJobs}</p></div> : <ul className="posts">{data.map((j) => {
        const people = Object.values(j.counts ?? {}).reduce((a, b) => a + b, 0), fresh = j.counts?.sent ?? 0
        return (
          <li key={j.id} data-status={j.status}>
            <div><Link to={`/company/jobs/${j.id}`}><h2>{j.title}</h2></Link><p>{f.city(j.city)}, {f.pay(j.payMin, j.payMax)} {t.perDay}, {t.starts} {f.day(j.start)}</p></div>
            <div className="places"><span className="slots" aria-hidden="true">{Array.from({ length: Math.min(j.positions, 12) }, (_, i) => <i key={i} data-on={i < (j.hired ?? 0)} />)}</span>{t.filled(j.hired ?? 0, j.positions)}</div>
            <div><strong>{t.applicants(people)}</strong> {fresh > 0 && <b className="count">{t.toRead(fresh)}</b>}</div>
            <div className="row"><span className="tag" data-status={j.status}>{t.jobStatus[j.status]}</span>{j.status === 'open' ? <button className="link" onClick={() => void set(j, 'paused')}>{t.pause}</button> : <button className="link" onClick={() => void set(j, 'open')}>{t.reopen}</button>}{j.status !== 'closed' && <button className="link" onClick={() => void set(j, 'closed')}>{t.close}</button>}<Link to={`/company/jobs/${j.id}/edit`}>{t.edit}</Link></div>
          </li>)
      })}</ul>}
    </div>
  )
}
