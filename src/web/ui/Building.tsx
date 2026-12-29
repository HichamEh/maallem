import type { KeyboardEvent, ReactNode } from 'react'
import type { Trade } from '../../core/catalog'
import { useApp } from '../app'

const INK = '#10292e', LINE = 3
const W = 118, H = 82, X = 226, TOP = 176
/** One room of the building, with its top-left corner at 0,0. */
const ROOMS: { trade: Trade; col: number; row: number; fill: string; art: ReactNode }[] = [
  { trade: 'steel', col: 0, row: 0, fill: 'none', art: <path d="M0 82 118 0M0 0l118 82" stroke={INK} strokeWidth="6" /> },
  { trade: 'rebar', col: 1, row: 0, fill: 'none', art: <><path d={Array.from({ length: 9 }, (_, i) => `M${8 + i * 13} 6v76`).join('')} stroke={INK} strokeWidth="2.5" /><path d="M0 24h118M0 44h118M0 64h118" stroke={INK} strokeWidth="2.5" /></> },
  { trade: 'electrician', col: 0, row: 1, fill: '#ffe08a', art: <><path d="M0 14h70v16" fill="none" stroke={INK} strokeWidth="3" /><path d="M62 30h16l5 12H57Z" fill={INK} /><circle cx="70" cy="47" r="7" fill="#fff" stroke={INK} strokeWidth="2" /><path d="M20 14v34M12 48h16v16H12Z" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M17 54v4M23 54v4" stroke={INK} strokeWidth="2.5" /></> },
  { trade: 'plumber', col: 1, row: 1, fill: '#bfe3e6', art: <><path d="M14 0v50q0 12 12 12h32V38" fill="none" stroke={INK} strokeWidth="11" /><path d="M14 0v50q0 12 12 12h32V38" fill="none" stroke="#3f9aa3" strokeWidth="5" /><path d="M74 58h34v8q0 12-12 12H86q-12 0-12-12Z" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M91 58V44h-9" fill="none" stroke={INK} strokeWidth="4" /></> },
  { trade: 'painter', col: 0, row: 2, fill: '#fff', art: <><path d="M0 0h74v34H62v18H50V38H38v26H24V44H0Z" fill="#e4572e" /><path d="M86 14h22v11H86ZM97 25v9H84v14" fill="none" stroke={INK} strokeWidth="4" /><path d="M80 48h8v26h-8Z" fill={INK} /></> },
  { trade: 'tiler', col: 1, row: 2, fill: '#2e7f88', art: <path d={`${Array.from({ length: 5 }, (_, i) => `M${20 + i * 20} 0v82`).join('')}M0 21h118M0 41h118M0 61h118`} stroke="#fff" strokeWidth="2.5" /> },
  { trade: 'mason', col: 0, row: 3, fill: '#c8462a', art: <path d={[0, 1, 2, 3, 4].map((r) => `M0 ${16 + r * 16}h118${Array.from({ length: 5 }, (_, i) => `M${(r % 2 ? 4 : 17) + i * 26} ${r * 16}v16`).join('')}`).join('')} stroke="#ffd9c7" strokeWidth="2.5" /> },
  { trade: 'formwork', col: 1, row: 3, fill: '#f6c445', art: <><path d="M39 0v82M78 0v82M0 27h118M0 56h118" stroke={INK} strokeWidth="3" /><path d="M118 10 150 82M118 46l18 36" stroke={INK} strokeWidth="5" /></> }
]

/** The building on the home page. Every part is a trade, and pressing it searches for that trade. */
export function Building({ total, onPick }: { total: Partial<Record<Trade, number>>; onPick: (t: Trade) => void }) {
  const { t, f, lang } = useApp()
  const part = (trade: Trade, transform: string, badge: [number, number], art: ReactNode, area: ReactNode) => {
    const n = total[trade] ?? 0, name = t.trade[trade]
    const press = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(trade) } }
    return (
      <g key={trade} className="part" transform={transform} role="button" tabIndex={0} aria-label={`${name}, ${t.results(n)}`} onClick={() => onPick(trade)} onKeyDown={press}>
        {art}{area}
        <g className="badge" transform={`translate(${badge[0]} ${badge[1]})`} aria-hidden="true"><circle r="13" fill={INK} /><text y="5" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="800">{f.n(n)}</text></g>
        <g className="name" transform={`translate(${badge[0]} ${badge[1] - 24})`} aria-hidden="true"><rect x={-name.length * 4.3 - 10} y="-14" width={name.length * 8.6 + 20} height="26" rx="4" fill="#fff" stroke={INK} strokeWidth="2" /><text y="4" textAnchor="middle" fill={INK} fontSize="14" fontWeight="700" direction={lang === 'ar' ? 'rtl' : 'ltr'}>{name}</text></g>
      </g>
    )
  }
  const hit = (d: string) => <path d={d} fill="#fff" fillOpacity="0" className="hit" />
  return (
    <svg className="building" viewBox="0 0 640 600" direction="ltr" role="group" aria-label={t.pickTrade}>
      <path d="M-3000 520h7000v90h-7000Z" fill={INK} />
      <path d="M20 520h170l-16 46H40Z" fill="#6b4a34" />
      {part('crane', 'translate(0 0)', [560, 268], <>
        <g fill="none" stroke={INK} strokeWidth="5"><path d="M546 520V66M574 520V66" /><path strokeWidth="3" d={Array.from({ length: 14 }, (_, i) => `M546 ${66 + i * 32.4} L574 ${98.4 + i * 32.4} M574 ${66 + i * 32.4} L546 ${98.4 + i * 32.4}`).join(' ')} /><path d="M130 56h500M150 70h470M560 8 220 56M560 8l64 48" /><path strokeWidth="3" d={Array.from({ length: 22 }, (_, i) => `M${150 + i * 18} ${i % 2 ? 56 : 70}l18 ${i % 2 ? 14 : -14}`).join(' ')} /></g>
        <path d="M552 74h34v30h-34Z" fill="#fff" stroke={INK} strokeWidth="4" /><path d="M594 60h32v34h-32Z" fill={INK} />
        <g className="load"><path d="M262 70v44" stroke={INK} strokeWidth="3" /><path d="M230 126 262 112l32 14" fill="none" stroke={INK} strokeWidth="3" /><path d="M222 126h80v9h-80Z" fill="#f6c445" stroke={INK} strokeWidth="3" /></g></>, hit('M530 40h60v480h-60ZM130 40h510v40H130Z'))}
      {part('roofer', 'translate(0 0)', [306, 152], <path d="M206 176 344 132v44Z" fill="#46585c" stroke={INK} strokeWidth={LINE} strokeLinejoin="round" />, hit('M206 176 344 128v48Z'))}
      {part('carpenter', 'translate(0 0)', [394, 160], <path d="M344 176v-44l138 44ZM390 176v-29M436 176v-14M344 176l46-29M390 176l46-14" fill="none" stroke="#7a4a21" strokeWidth="7" strokeLinejoin="round" />, hit('M344 176v-48l138 48Z'))}
      {ROOMS.map((r) => part(r.trade, `translate(${X + r.col * W} ${TOP + r.row * H})`, [W / 2, H / 2], <><rect width={W} height={H} fill={r.fill === 'none' ? '#ff7a45' : r.fill} />{r.art}<rect width={W} height={H} fill="none" stroke={INK} strokeWidth="5" /></>, hit(`M0 0h${W}v${H}H0Z`)))}
      <path d="M212 504h264v16H212Z" fill="#b9c4c4" stroke={INK} strokeWidth={LINE} />
      {part('digger', 'translate(0 0)', [70, 462], <g stroke={INK} strokeWidth={LINE} strokeLinejoin="round"><path d="M22 500h92a10 10 0 0 1 0 20H22a10 10 0 0 1 0-20Z" fill="#46585c" /><path d="M30 462h80v36H30Z" fill="#f6c445" /><path d="M66 430h36v34H66Z" fill="#fff" /><path d="m104 474 40-56 34 40" fill="none" strokeWidth="13" /><path d="m104 474 40-56 34 40" fill="none" stroke="#f6c445" strokeWidth="7" /><path d="m166 456 26 4-4 30-24-8Z" fill="#46585c" /></g>, hit('M8 410h186v112H8Z'))}
      {part('labourer', 'translate(0 0)', [508, 474], <g stroke={INK} strokeWidth={LINE} strokeLinejoin="round"><path d="M486 486h46l-10 20h-26Z" fill="#fff" /><path d="m486 486-14-6M494 506l-10 12" strokeWidth="4" /><circle cx="522" cy="512" r="8" fill="#46585c" /></g>, hit('M478 456h62v66h-62Z'))}
      {part('foreman', 'translate(0 0)', [608, 470], <g stroke={INK} strokeWidth={LINE}><path d="M584 452h52v68h-52Z" fill="#fff" /><path d="M592 488h16v32h-16Z" fill="#2e7f88" /></g>, hit('M582 448h58v72h-58Z'))}
    </svg>
  )
}
