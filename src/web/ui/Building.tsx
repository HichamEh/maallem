import type { KeyboardEvent, ReactNode } from 'react'
import type { Trade } from '../../core/catalog'
import { useApp } from '../app'

const INK = '#10292e', LINE = 3
const W = 88, H = 82, X = 212, TOP = 176
const star = (x: number, y: number, r: number) => `M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}ZM${x} ${y - r * 1.414}l${r * 1.414} ${r * 1.414} ${-r * 1.414} ${r * 1.414} ${-r * 1.414} ${-r * 1.414}Z`
/** One room of the building, with its top-left corner at 0,0. The top floor is still a frame, so its two rooms are wider. */
const ROOMS: { trade: Trade; x: number; row: number; w?: number; fill: string; art: ReactNode }[] = [
  { trade: 'steel', x: 0, row: 0, w: 132, fill: '#ff7a45', art: <path d="M0 82 132 0M0 0l132 82" stroke={INK} strokeWidth="6" /> },
  { trade: 'rebar', x: 132, row: 0, w: 132, fill: '#ff7a45', art: <><path d={Array.from({ length: 10 }, (_, i) => `M${8 + i * 13} 6v76`).join('')} stroke={INK} strokeWidth="2.5" /><path d="M0 24h132M0 44h132M0 64h132" stroke={INK} strokeWidth="2.5" /></> },
  { trade: 'electrician', x: 0, row: 1, fill: '#ffe08a', art: <><path d="M0 12h64v12" fill="none" stroke={INK} strokeWidth="3" /><path d="M56 24h16l5 11H51Z" fill={INK} /><circle cx="64" cy="39" r="6" fill="#fff" stroke={INK} strokeWidth="2" /><path d="M16 12v36M8 48h16v16H8Z" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M13 54v4M19 54v4" stroke={INK} strokeWidth="2.5" /></> },
  { trade: 'plumber', x: W, row: 1, fill: '#bfe3e6', art: <><path d="M12 0v50q0 12 10 12h26" fill="none" stroke={INK} strokeWidth="11" /><path d="M12 0v50q0 12 10 12h26" fill="none" stroke="#3f9aa3" strokeWidth="5" /><path d="M46 56h36v8q0 12-12 12H58q-12 0-12-12Z" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M72 55V34h-8" fill="none" stroke={INK} strokeWidth="4" /></> },
  { trade: 'aluminium', x: W * 2, row: 1, fill: '#fff', art: <><path d="M12 12h64v58H12Z" fill="#8fd0e0" stroke={INK} strokeWidth="4" /><path d="M44 12v58" stroke={INK} strokeWidth="4" /><path d="m18 36 16-18M52 64l18-20" stroke="#fff" strokeWidth="4" /><path d="M39 36v12M49 36v12" stroke={INK} strokeWidth="3" /></> },
  { trade: 'painter', x: 0, row: 2, fill: '#fff', art: <><path d="M0 0h58v32H48v18H38V38H28v26H16V44H0Z" fill="#e4572e" /><path d="M62 12h20v11H62ZM72 23v9H62v14" fill="none" stroke={INK} strokeWidth="4" /><path d="M58 46h8v26h-8Z" fill={INK} /></> },
  { trade: 'plasterer', x: W, row: 2, fill: '#f7ead2', art: <><path d={Array.from({ length: 6 }, (_, i) => star(9 + i * 14, 9, 4)).join('')} fill="none" stroke="#a8804a" strokeWidth="1.6" /><path d="M0 18h88" stroke="#a8804a" strokeWidth="2.5" /><path d="M22 82V58q-7-6-7-15 0-22 29-22t29 22q0 9-7 15v24Z" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M29 82V56q-6-5-6-13 0-15 21-15t21 15q0 8-6 13v26" fill="none" stroke="#a8804a" strokeWidth="2" /></> },
  { trade: 'tiler', x: W * 2, row: 2, fill: '#2e7f88', art: <path d="M22 0v82M44 0v82M66 0v82M0 21h88M0 41h88M0 61h88" stroke="#fff" strokeWidth="2.5" /> },
  { trade: 'mason', x: 0, row: 3, fill: '#c8462a', art: <path d={[0, 1, 2, 3, 4].map((r) => `M0 ${16 + r * 16}h88${Array.from({ length: 4 }, (_, i) => `M${(r % 2 ? 4 : 17) + i * 26} ${r * 16}v16`).join('')}`).join('').replace(/M95 \d+v16/g, '')} stroke="#ffd9c7" strokeWidth="2.5" /> },
  { trade: 'zellige', x: W, row: 3, fill: '#1d6b4f', art: <><path d={[14, 44, 74].flatMap((x) => [14, 68].map((y) => star(x, y, 7))).join('') + star(14, 41, 7) + star(74, 41, 7)} fill="#fff" stroke={INK} strokeWidth="1" /><path d={[29, 59].flatMap((x) => [27.5, 54.5].map((y) => star(x, y, 4))).join('')} fill="#f6c445" stroke={INK} strokeWidth="1" /></> },
  { trade: 'formwork', x: W * 2, row: 3, fill: '#f6c445', art: <><path d="M29 0v82M59 0v82M0 27h88M0 56h88" stroke={INK} strokeWidth="3" /><path d="M88 10 120 82M88 46l18 36" stroke={INK} strokeWidth="5" /></> }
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
      {part('waterproofer', 'translate(0 0)', [262, 157], <><path d="M206 176v-24h12v8h12v-8h12v8h12v-8h12v8h12v-8h12v8h12v-8h12v8h12v-8h12v24Z" fill="#d98a5b" stroke={INK} strokeWidth={LINE} strokeLinejoin="round" /><path d="M206 172h112" stroke={INK} strokeWidth="6" /><circle cx="312" cy="164" r="8" fill="#46585c" stroke={INK} strokeWidth={LINE} /></>, hit('M200 142h128v34H200Z'))}
      {part('carpenter', 'translate(0 0)', [408, 156], <path d="M340 176v-42M408 176v-42M476 176v-42M328 134h160M344 134v-9M364 134v-9M384 134v-9M404 134v-9M424 134v-9M444 134v-9M464 134v-9" fill="none" stroke="#7a4a21" strokeWidth="7" />, hit('M328 122h160v54H328Z'))}
      {ROOMS.map((r) => part(r.trade, `translate(${X + r.x} ${TOP + r.row * H})`, [(r.w ?? W) / 2, H / 2], <><rect width={r.w ?? W} height={H} fill={r.fill} />{r.art}<rect width={r.w ?? W} height={H} fill="none" stroke={INK} strokeWidth="5" /></>, hit(`M0 0h${r.w ?? W}v${H}H0Z`)))}
      <path d="M206 504h276v16H206Z" fill="#b9c4c4" stroke={INK} strokeWidth={LINE} />
      {part('digger', 'translate(0 0)', [70, 462], <g stroke={INK} strokeWidth={LINE} strokeLinejoin="round"><path d="M22 500h92a10 10 0 0 1 0 20H22a10 10 0 0 1 0-20Z" fill="#46585c" /><path d="M30 462h80v36H30Z" fill="#f6c445" /><path d="M66 430h36v34H66Z" fill="#fff" /><path d="m104 474 40-56 34 40" fill="none" strokeWidth="13" /><path d="m104 474 40-56 34 40" fill="none" stroke="#f6c445" strokeWidth="7" /><path d="m166 456 26 4-4 30-24-8Z" fill="#46585c" /></g>, hit('M8 410h186v112H8Z'))}
      {part('labourer', 'translate(0 0)', [508, 474], <g stroke={INK} strokeWidth={LINE} strokeLinejoin="round"><path d="M486 486h46l-10 20h-26Z" fill="#fff" /><path d="m486 486-14-6M494 506l-10 12" strokeWidth="4" /><circle cx="522" cy="512" r="8" fill="#46585c" /></g>, hit('M478 456h62v66h-62Z'))}
      {part('foreman', 'translate(0 0)', [608, 470], <g stroke={INK} strokeWidth={LINE}><path d="M584 452h52v68h-52Z" fill="#fff" /><path d="M592 488h16v32h-16Z" fill="#2e7f88" /></g>, hit('M582 448h58v72h-58Z'))}
    </svg>
  )
}
