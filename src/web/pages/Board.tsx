import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MOVES, type Status } from '../../core/catalog'
import type { Application, Job } from '../../core/types'
import { useApp, useLoad, useTitle } from '../app'
import { call } from '../client'
import { MoveMenu, useMove } from '../ui/Moves'
import { Level, Loading, Problem, StatusTag } from '../ui/parts'
import { certState } from '../ui/People'

const COLUMNS: { key: 'new' | 'shortlisted' | 'interview' | 'offer' | 'hired'; has: Status[] }[] = [{ key: 'new', has: ['sent', 'viewed'] }, { key: 'shortlisted', has: ['shortlisted'] }, { key: 'interview', has: ['interview'] }, { key: 'offer', has: ['offer'] }, { key: 'hired', has: ['hired'] }]

export default function Board() {
  const { id } = useParams(), { t, f, me } = useApp()
  const job = useLoad(() => call<Job>('GET', `/jobs/${id}`), [id]), people = useLoad(() => call<Application[]>('GET', `/jobs/${id}/applications`), [id, me?.alerts])
  const [drag, setDrag] = useState<Application | null>(null)
  const done = () => void people.reload(), { start, dialog } = useMove(done)
  useTitle(job.data?.title ?? t.board)
  if (job.error || people.error) return <Problem error={job.error ?? people.error} />
  if (!job.data || !people.data) return <Loading />
  const ended = people.data.filter((a) => ['rejected', 'declined', 'withdrawn'].includes(a.status))
  const card = (a: Application) => (
    <li key={a.id} draggable={Boolean(MOVES.company[a.status])} onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(a.id)); setDrag(a) }} onDragEnd={() => setDrag(null)}>
      <Link to={`/applications/${a.id}`}><h3>{a.worker.name}</h3><p>{a.worker.profile.trade && t.trade[a.worker.profile.trade]}, {t.years(a.worker.profile.years)}</p></Link>
      <Level score={a.match.score} />
      <p className="hint">{a.worker.profile.certs.filter((c) => certState(c) !== 'expired').map((c) => t.cert[c.code]).join(t.comma)}</p>
      <div className="row between">{a.status === 'sent' ? <b className="count">{t.columns.new}</b> : a.unread > 0 ? <b className="count">{t.toRead(a.unread)}</b> : <span className="when">{f.ago(a.updated)}</span>}<MoveMenu compact a={a} onDone={done} /></div>
    </li>)
  return (
    <div className="page wide"><Link className="back" to="/company">{t.myJobs}</Link>
      <div className="row between"><div><h1>{job.data.title}</h1><p>{f.city(job.data.city)}, {f.pay(job.data.payMin, job.data.payMax)} {t.perDay}</p></div><div className="row"><Link className="button plain" to={`/company/jobs/${id}/edit`}>{t.edit}</Link><Link className="button" to={`/workers?job=${id}`}>{t.inviteSome}</Link></div></div>
      <div className="board">{COLUMNS.map((c) => {
        const target = c.has.at(-1)!, allowed = drag && target !== 'viewed' && MOVES.company[drag.status]?.includes(target), items = people.data!.filter((a) => c.has.includes(a.status))
        return <section key={c.key} data-drop={allowed ? 'yes' : drag ? 'no' : undefined} onDragOver={(e) => { if (allowed) e.preventDefault() }} onDrop={(e) => { e.preventDefault(); if (drag && allowed) start(drag, target); setDrag(null) }}><h2>{t.columns[c.key]} <span>{f.n(items.length)}</span></h2>{items.length ? <ul>{items.map(card)}</ul> : <p className="hint">{t.emptyColumn}</p>}</section>
      })}</div>
      {ended.length > 0 && <details className="over"><summary>{t.columns.ended} ({f.n(ended.length)})</summary><ul className="lines">{ended.map((a) => <li key={a.id}><Link to={`/applications/${a.id}`}><h3>{a.worker.name}</h3></Link><StatusTag status={a.status} /></li>)}</ul></details>}
      {dialog}
    </div>
  )
}
