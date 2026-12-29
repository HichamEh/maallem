import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CITIES, DAYS_PER_MONTH, type City } from '../core/catalog'
import type { Me } from '../core/types'
import { ApiError, call } from './client'
import { TEXT, type Lang, type Text } from './i18n'

interface App {
  me: Me | null | undefined; refresh: () => Promise<Me | null>; lang: Lang; setLang: (l: Lang) => void; t: Text; say: (text: string) => void; toast: string
  f: { n: (v: number) => string; city: (c: City) => string; money: (v: number) => string; pay: (a: number, b: number) => string; month: (a: number, b: number) => string; day: (iso: string) => string; ago: (iso: string) => string; clock: (iso: string) => string; ym: (v: string) => string }
}
const Context = createContext<App>(null as never)
export const useApp = () => useContext(Context)

const LOCALE = { en: 'en-GB', fr: 'fr-MA', ar: 'ar-MA' }
function firstLang(): Lang {
  try { const saved = localStorage.getItem('maallem-lang'); if (saved && saved in TEXT) return saved as Lang } catch { /* no storage */ }
  const l = navigator.language.slice(0, 2)
  return l in TEXT ? (l as Lang) : 'fr'
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined)
  const [lang, setLangState] = useState(firstLang)
  const [toast, setToast] = useState('')
  const timer = useRef(0)
  const refresh = useCallback(async () => { const m = await call<Me | null>('GET', '/me').catch(() => null); setMe(m); return m }, [])
  const setLang = useCallback((l: Lang) => { setLangState(l); try { localStorage.setItem('maallem-lang', l) } catch { /* no storage */ } }, [])
  const say = useCallback((text: string) => { setToast(text); clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(''), 5000) }, [])

  useEffect(() => { void refresh() }, [refresh])
  // A message for one person must not stay on screen for the next one.
  useEffect(() => setToast(''), [me?.id])
  // New messages and alerts appear without a reload, only while the page is visible.
  useEffect(() => {
    const id = setInterval(() => { if (me && !document.hidden) void refresh() }, 15000)
    return () => clearInterval(id)
  }, [me, refresh])
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr' }, [lang])

  const f = useMemo(() => {
    const L = LOCALE[lang], digits = lang === 'ar' ? { numberingSystem: 'latn' } : {}
    const n = new Intl.NumberFormat(L, digits), plain = (v: number, d = Number.isInteger(v) ? 0 : 2) => new Intl.NumberFormat(L === 'fr-MA' ? 'fr-FR' : L, { minimumFractionDigits: d, maximumFractionDigits: d, ...digits }).format(v), money = (v: number, d = Number.isInteger(v) ? 0 : 2) => `${plain(v, d)} ${TEXT[lang].dh}`
    const day = new Intl.DateTimeFormat(L, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC', ...digits }), clock = new Intl.DateTimeFormat(L, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', ...digits })
    const month = new Intl.DateTimeFormat(L, { month: 'short', year: 'numeric', timeZone: 'UTC', ...digits }), ago = new Intl.RelativeTimeFormat(L, { numeric: 'auto', ...digits })
    const range = (a: string, b: string) => `${a === b ? a : `${a} – ${b}`} ${TEXT[lang].dh}`
    return {
      n: (v: number) => n.format(v), money, city: (c: City) => (lang === 'ar' ? CITIES[c][3] : TEXT[lang].cityName[c] ?? c), pay: (a: number, b: number) => range(plain(a), plain(b)), day: (iso: string) => day.format(new Date(iso)), clock: (iso: string) => clock.format(new Date(iso)), ym: (v: string) => month.format(new Date(`${v}-01`)),
      month: (a: number, b: number) => { const r = (v: number) => plain(Math.round((v * DAYS_PER_MONTH) / 10) * 10, 0); return range(r(a), r(b)) },
      ago: (iso: string) => { const h = (Date.parse(iso) - Date.now()) / 3600000; return h > -1 ? ago.format(Math.min(0, Math.round(h * 60)), 'minute') : h > -20 ? ago.format(Math.round(h), 'hour') : ago.format(Math.round(h / 24), 'day') }
    }
  }, [lang])
  const value = useMemo(() => ({ me, refresh, lang, setLang, t: TEXT[lang], say, toast, f }), [me, refresh, lang, setLang, say, toast, f])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export const errorText = (t: Text, e: unknown) => (e instanceof ApiError ? (e.code === 'invalid' ? t.checkForm : t.error[e.code] ?? t.error.other!) : t.error.other!)

/** Loads data for a page, and again whenever a key changes. Late answers for an old key are ignored. */
export function useLoad<T>(load: () => Promise<T>, keys: unknown[]) {
  const [data, setData] = useState<T | undefined>(), [error, setError] = useState<unknown>()
  const turn = useRef(0)
  const reload = useCallback(async () => {
    const mine = ++turn.current
    try { const d = await load(); if (mine === turn.current) { setData(d); setError(undefined) } } catch (e) { if (mine === turn.current) setError(e) }
  }, keys)
  useEffect(() => { void reload() }, [reload])
  return { data, error, reload, setData }
}
export function useTitle(title: string) { useEffect(() => { document.title = `${title} · Maallem` }, [title]) }
