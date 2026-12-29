import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import type { Status } from '../../core/catalog'
import type { Alert } from '../../core/types'
import { useApp, useLoad, useTitle } from '../app'
import { call } from '../client'
import { Loading, Problem } from '../ui/parts'

export default function Alerts() {
  const { t, f, me, refresh } = useApp()
  const { data, error } = useLoad(() => call<Alert[]>('GET', '/alerts'), [])
  useTitle(t.alerts)
  useEffect(() => { if (data?.some((a) => !a.read)) void call('POST', '/alerts/read').then(refresh) }, [data, refresh])
  if (error) return <Problem error={error} />
  if (!data) return <Loading />
  const text = (a: Alert) => { const d = { ...a.data, state: a.data.status ? t.status[a.data.status as Status] : '' } as Record<string, string>; return a.kind === 'applied' ? t.alert.applied(d) : a.kind === 'invited' ? t.alert.invited(d) : a.kind === 'filled' ? t.alert.filled(d) : me?.role === 'worker' ? t.alert.toWorker(d) : t.alert.toCompany(d) }
  return <div className="page"><h1>{t.alerts}</h1>{data.length === 0 ? <div className="empty"><p>{t.noAlerts}</p></div> : <ul className="lines">{data.map((a) => <li key={a.id} data-new={!a.read}><Link to={a.data.application ? `/applications/${a.data.application}` : me?.role === 'worker' ? `/jobs/${a.data.job}` : `/company/jobs/${a.data.job}`}>{text(a)}</Link><span className="when">{f.ago(a.at)}</span></li>)}</ul>}</div>
}
