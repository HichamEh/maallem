import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CITY_NAMES, REGIONS, regionOf, type Cert } from '../../core/catalog'
import type { Application, Job, Match, Status } from './types'
import { errorText, useApp } from '../app'

/** A spirit level: the bubble sits in the middle when the job fits. */
export function Level({ score, large }: { score: number; large?: boolean }) {
  const { t } = useApp()
  return <span className={large ? 'level large' : 'level'} data-fit={score >= 75 ? 'good' : score >= 50 ? 'fair' : 'low'}><i aria-hidden="true"><b style={{ insetInlineStart: `${50 - (100 - score) * 0.38}%` }} /></i>{t.match(score)}</span>
}

export function Why({ match }: { match: Match }) {
  const { t, f } = useApp()
  const names = (codes: Cert[]) => codes.map((c) => t.cert[c]).join(t.comma)
  return (
    <ul className="why">
      {match.reasons.map((r) => {
        const notes = [r.missing?.length ? t.whyMissing(names(r.missing)) : '', r.expired?.length ? t.whyExpired(names(r.expired)) : '', r.km ? t.whyKm(f.n(r.km)) : ''].filter(Boolean)
        return <li key={r.key} data-full={r.points === r.max}><strong>{t.why[r.key]}</strong><span>{notes.length ? notes.join('. ') : r.points === r.max ? t.whyGood : t.whyNot}</span><em>{f.n(r.points)}/{f.n(r.max)}</em></li>
      })}
    </ul>
  )
}

export function Field({ label, error, hint, optional, children }: { label: string; error?: string | undefined; hint?: string; optional?: boolean; children: (p: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode }) {
  const id = useId(), { t } = useApp()
  const describe = [error && `${id}-e`, hint && `${id}-h`].filter(Boolean).join(' ') || undefined
  return <div className="field"><label htmlFor={id}>{label}{optional && <small> ({t.optional})</small>}</label>{children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describe })}{error && <p className="wrong" id={`${id}-e`}>{t.field[error] ?? t.field.invalid}</p>}{hint && <p className="hint" id={`${id}-h`}>{hint}</p>}</div>
}

export function CityOptions() {
  const { t, f } = useApp()
  return <>{REGIONS.map((r) => <optgroup key={r} label={t.region[r]}>{CITY_NAMES.filter((x) => regionOf(x) === r).map((x) => <option key={x} value={x}>{f.city(x)}</option>)}</optgroup>)}</>
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}><div className="sheet"><h2 id={id}>{title}</h2>{children}</div></dialog>
}
export function Confirm({ text, danger, onYes, onNo }: { text: string; danger?: boolean; onYes: () => void; onNo: () => void }) {
  const { t } = useApp()
  return <Dialog title={text} onClose={onNo}><div className="row end"><button className="button plain" onClick={onNo}>{t.no}</button><button className={danger ? 'button danger' : 'button'} onClick={onYes}>{t.yes}</button></div></Dialog>
}

export function Problem({ error }: { error: unknown }) { const { t } = useApp(); return <div className="empty"><p role="alert">{errorText(t, error)}</p><Link className="button plain" to="/">{t.back}</Link></div> }
export function Loading() { const { t } = useApp(); return <p className="loading" role="status">{t.loading}</p> }

export function JobFacts({ job }: { job: Job }) {
  const { t, f } = useApp()
  return <ul className="facts"><li>{f.city(job.city)}</li><li>{t.contract[job.contract]}</li><li>{t.starts} {f.day(job.start)}</li><li className="plus">{t.cnss}</li>{job.housing && <li className="plus">{t.housing}</li>}{job.transport && <li className="plus">{t.transport}</li>}</ul>
}

export function StatusTag({ status }: { status: Status }) { const { t } = useApp(); return <span className="tag" data-status={status}>{t.status[status]}</span> }

export function Steps({ a }: { a: Application }) {
  const { t, f, me } = useApp()
  return <ol className="steps">{a.steps.map((s, i) => <li key={i} data-status={s.status}><strong>{t.status[s.status]}</strong><span>{f.clock(s.at)}, {s.by === me?.role ? t.stepBy.worker : s.by === 'worker' ? a.worker.name : a.job.company}</span></li>)}</ol>
}
