import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FINAL, isMobile, MOVES, showPhone, type Status } from '../../core/catalog'
import type { Application, Message } from '../../core/types'
import { errorText, useApp, useLoad, useTitle } from '../app'
import { call, IS_DEMO } from '../client'
import { MoveMenu } from '../ui/Moves'
import { Confirm, Level, Loading, Problem, StatusTag, Steps, Why } from '../ui/parts'
import { CertList, PastList } from '../ui/People'

function Chat({ id, closed }: { id: number; closed: boolean }) {
  const { t, f, say, refresh } = useApp()
  const { data, reload } = useLoad(() => call<Message[]>('GET', `/applications/${id}/messages`), [id])
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), end = useRef<HTMLOListElement>(null)
  useEffect(() => { const timer = setInterval(() => { if (!document.hidden) void reload() }, 6000); return () => clearInterval(timer) }, [reload])
  useEffect(() => { end.current?.scrollTo(0, end.current.scrollHeight); void refresh() }, [data?.length, refresh])
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    try { await call('POST', `/applications/${id}/messages`, { body: text }); setText(''); await reload() } catch (x) { say(errorText(t, x)) } finally { setBusy(false) }
  }
  const lastMine = data?.findLast((m) => m.mine)
  return (
    <section className="chat"><h2>{t.chat}</h2>
      {data?.length === 0 && <p className="hint">{t.noMessages}</p>}
      <ol ref={end} aria-live="polite">{data?.map((m) => <li key={m.id} data-mine={m.mine}><p dir="auto">{m.body}</p><span>{f.clock(m.at)}{m === lastMine && m.read && `, ${t.seen}`}</span></li>)}</ol>
      {closed ? <p className="hint">{t.chatClosed}</p> : <form onSubmit={(e) => void send(e)}><label className="hidden" htmlFor="say">{t.writeMessage}</label><textarea id="say" rows={2} dir="auto" maxLength={2000} placeholder={t.writeMessage} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) void send(e) }} /><button className="button" disabled={busy || !text.trim()}>{t.send}</button></form>}
    </section>
  )
}

export default function ApplicationPage() {
  const { id } = useParams(), { t, f, me, say, refresh } = useApp()
  const { data: a, error, reload, setData } = useLoad(() => call<Application>('GET', `/applications/${id}`), [id, me?.alerts])
  const [ask, setAsk] = useState<Status | null>(null)
  useTitle(a ? (me?.role === 'worker' ? a.job.title : a.worker.name) : t.applicationFor)
  if (error) return <Problem error={error} />
  if (!a) return <Loading />
  const worker = me?.role === 'worker'
  const move = async (status: Status) => { setAsk(null); try { setData(await call<Application>('POST', `/applications/${a.id}/status`, { status })); void refresh() } catch (e) { say(errorText(t, e)); void reload() } }
  const p = a.worker.profile
  return (
    <div className="page case">
      <Link className="back" to={worker ? '/applications' : `/company/jobs/${a.job.id}`}>{t.back}</Link>
      <header><h1>{worker ? a.job.title : a.worker.name}</h1><p>{worker ? `${a.job.company}, ${f.city(a.job.city)}` : a.job.title}</p><div className="row"><StatusTag status={a.status} /><Level score={a.match.score} />{worker && <Link to={`/jobs/${a.job.id}`}>{t.viewJob}</Link>}{!worker && <MoveMenu a={a} onDone={(x) => { setData(x); void refresh() }} />}</div></header>
      {a.offer && ['offer', 'hired'].includes(a.status) && <section className="offer"><h2>{worker && a.status === 'offer' ? t.openOffer : t.status[a.status]}</h2><p>{t.offerText(f.money(a.offer.pay), f.day(a.offer.start))}</p>{worker && a.status === 'offer' && <div className="row"><button className="button" onClick={() => setAsk('hired')}>{t.accept}</button><button className="button plain" onClick={() => setAsk('declined')}>{t.decline}</button></div>}</section>}
      <div className="split">
        <div>
          <Chat id={a.id} closed={FINAL.includes(a.status) && a.status !== 'hired'} />
          {a.message && <section><h2>{t.yourMessage}</h2><p dir="auto" className="quote">{a.message}</p></section>}
        </div>
        <div>
          <Steps a={a} />
          {!worker && <section className="person"><h2>{t.profile}</h2><p>{p.trade && t.trade[p.trade]}, {t.years(p.years)}, {p.city && f.city(p.city)}</p><p dir="auto">{p.about}</p>
            <h3>{t.contact}</h3>{p.phone || a.worker.email ? <div className="contact">{/* The invented numbers of the demo could belong to someone, so the demo never calls or writes to them. */}
              {p.phone && (IS_DEMO ? <span dir="ltr">{showPhone(p.phone)}</span> : <a href={`tel:${p.phone}`} dir="ltr">{showPhone(p.phone)}</a>)}{p.phone && isMobile(p.phone) && (IS_DEMO ? <button className="button small" onClick={() => say(t.waDemo)}>{t.whatsapp}</button> : <a className="button small" target="_blank" rel="noreferrer" href={`https://wa.me/${p.phone.slice(1)}?text=${encodeURIComponent(t.waText(a.worker.name, a.job.title))}`}>{t.whatsapp}</a>)}{a.worker.email && <a href={`mailto:${a.worker.email}`}>{a.worker.email}</a>}</div> : <p className="hint">{t.contactLater}</p>}
            <h3>{t.certsTitle}</h3><CertList certs={p.certs} />{p.past.length > 0 && <><h3>{t.pastTitle}</h3><PastList past={p.past} /></>}</section>}
          <section><h2>{t.whyMatch}</h2><Why match={a.match} /></section>
          {worker && MOVES.worker[a.status]?.includes('withdrawn') && <button className="link danger" onClick={() => setAsk('withdrawn')}>{t.withdraw}</button>}
        </div>
      </div>
      {ask && <Confirm text={ask === 'hired' ? t.confirmAccept : ask === 'declined' ? t.confirmDecline : t.confirmWithdraw} danger={ask !== 'hired'} onNo={() => setAsk(null)} onYes={() => void move(ask)} />}
    </div>
  )
}
