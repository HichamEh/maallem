import { useState } from 'react'
import { MAX_DAY, MIN_DAY, MOVES, type Status } from '../../core/catalog'
import type { Application } from '../../core/types'
import { errorText, useApp } from '../app'
import { ApiError, call } from '../client'
import { Confirm, Dialog, Field } from './parts'

/** Moves an application. Offers ask for pay and a date, and a refusal asks for confirmation. */
export function useMove(onDone: (a: Application) => void) {
  const { t, f, say } = useApp()
  const [ask, setAsk] = useState<{ a: Application; to: Status } | null>(null)
  const [offer, setOffer] = useState({ pay: '', start: '' }), [error, setError] = useState<unknown>()
  const send = async (a: Application, status: Status, extra: object = {}) => {
    try { onDone(await call<Application>('POST', `/applications/${a.id}/status`, { status, ...extra })); setAsk(null) } catch (e) {
      if (status === 'offer' && e instanceof ApiError && e.code === 'invalid') setError(e)
      else { setAsk(null); say(errorText(t, e)); onDone(await call<Application>('GET', `/applications/${a.id}`)) }
    }
  }
  const start = (a: Application, to: Status) => {
    if (to === 'offer') { const today = new Date().toISOString().slice(0, 10); setError(undefined); setOffer({ pay: String(a.job.payMax), start: a.job.start > today ? a.job.start : today }) }
    if (to === 'offer' || to === 'rejected') setAsk({ a, to })
    else void send(a, to)
  }
  const fields = error instanceof ApiError ? error.fields : {}
  const dialog = !ask ? null : ask.to === 'rejected' ? <Confirm danger text={t.confirmReject(ask.a.worker.name)} onNo={() => setAsk(null)} onYes={() => void send(ask.a, 'rejected')} /> : (
    <Dialog title={t.offerTitle(ask.a.worker.name)} onClose={() => setAsk(null)}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); void send(ask.a, 'offer', { offer: { pay: Number(offer.pay), start: offer.start } }) }}>
        <p>{ask.a.job.title}, {f.pay(ask.a.job.payMin, ask.a.job.payMax)} {t.perDay}{ask.a.worker.profile.rate ? `. ${t.wants(f.money(ask.a.worker.profile.rate))}` : ''}</p>
        <div className="two"><Field label={t.pay} error={fields['offer.pay']}>{(p) => <input {...p} type="number" min={MIN_DAY} max={MAX_DAY} step="any" inputMode="decimal" value={offer.pay} onChange={(e) => setOffer({ ...offer, pay: e.target.value })} />}</Field>
          <Field label={t.startDate} error={fields['offer.start']}>{(p) => <input {...p} type="date" value={offer.start} onChange={(e) => setOffer({ ...offer, start: e.target.value })} />}</Field></div>
        <div className="row end"><button type="button" className="button plain" onClick={() => setAsk(null)}>{t.cancel}</button><button className="button">{t.sendOffer}</button></div>
      </form>
    </Dialog>
  )
  return { start, dialog }
}

export function MoveMenu({ a, onDone, compact }: { a: Application; onDone: (a: Application) => void; compact?: boolean }) {
  const { t } = useApp(), { start, dialog } = useMove(onDone)
  const options = (MOVES.company[a.status] ?? []).filter((s) => s !== 'viewed')
  if (!options.length) return null
  return <><label className={compact ? 'pick inline small' : 'pick inline'}><span className={compact ? 'hidden' : ''}>{t.moveTo}</span><select value="" onChange={(e) => start(a, e.target.value as Status)}><option value="" disabled>{compact ? t.moveTo : t.choose}</option>{options.map((s) => <option key={s} value={s}>{t.status[s]}</option>)}</select></label>{dialog}</>
}
