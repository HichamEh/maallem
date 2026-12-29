import { Link } from 'react-router-dom'
import { FINAL } from '../../core/catalog'
import type { Application } from '../../core/types'
import { useApp, useLoad, useTitle } from '../app'
import { call } from '../client'
import { Level, Loading, Problem, StatusTag } from '../ui/parts'

export default function Applications() {
  const { t, f, me } = useApp()
  const { data, error } = useLoad(() => call<Application[]>('GET', '/applications'), [me?.unread, me?.alerts])
  useTitle(t.applications)
  if (error) return <Problem error={error} />
  if (!data) return <Loading />
  const worker = me?.role === 'worker', ended = (a: Application) => FINAL.includes(a.status) && a.status !== 'hired'
  const list = (items: Application[]) => <ul className="lines">{items.map((a) => (
    <li key={a.id}><Link to={`/applications/${a.id}`}><h3>{worker ? a.job.title : a.worker.name}</h3><p>{worker ? `${a.job.company}, ${f.city(a.job.city)}` : a.job.title}</p></Link><Level score={a.match.score} /><StatusTag status={a.status} /><span className="when">{f.ago(a.updated)}</span>{a.unread > 0 && <b className="count">{t.toRead(a.unread)}</b>}</li>
  ))}</ul>
  return (
    <div className="page"><h1>{worker ? t.myApplications : t.applications}</h1>
      {data.length === 0 && <div className="empty"><p>{worker ? t.noApplications : t.noApplicants}</p><Link className="button" to={worker ? '/jobs' : '/workers'}>{worker ? t.find : t.inviteSome}</Link></div>}
      {data.some((a) => !ended(a)) && <section><h2>{t.active}</h2>{list(data.filter((a) => !ended(a)))}</section>}
      {data.some(ended) && <section><h2>{t.ended}</h2>{list(data.filter(ended))}</section>}
    </div>
  )
}
