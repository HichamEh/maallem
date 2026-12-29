import type { HeldCert, Past } from '../../core/types'
import { useApp } from '../app'

export function certState(c: HeldCert) {
  if (!c.expires) return 'ok'
  const days = (Date.parse(c.expires) - Date.now()) / 86400000
  return days < 0 ? 'expired' : days < 45 ? 'soon' : 'ok'
}
export function CertList({ certs }: { certs: HeldCert[] }) {
  const { t, f } = useApp()
  return <ul className="certs">{certs.map((c) => { const s = certState(c); return <li key={c.code} data-state={s}>{t.cert[c.code]}{c.expires && <span>{s === 'expired' ? `${t.expired} ${f.day(c.expires)}` : s === 'soon' ? `${t.endsSoon}, ${f.day(c.expires)}` : f.day(c.expires)}</span>}</li> })}</ul>
}
export function PastList({ past }: { past: Past[] }) {
  const { f } = useApp()
  return <ul className="past">{past.map((p, i) => <li key={i}><strong dir="auto">{p.title}</strong><span dir="auto">{p.company}</span><span>{f.ym(p.from)} – {p.to ? f.ym(p.to) : '…'}</span></li>)}</ul>
}
