import { useEffect, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import type { Role } from '../core/types'
import { useApp } from './app'
import { call, IS_DEMO } from './client'
import type { Lang } from './i18n'
import Alerts from './pages/Alerts'
import ApplicationPage from './pages/ApplicationPage'
import Applications from './pages/Applications'
import Board from './pages/Board'
import Home from './pages/Home'
import JobForm from './pages/JobForm'
import Jobs from './pages/Jobs'
import Login, { enterDemo } from './pages/Login'
import MyJobs from './pages/MyJobs'
import Profile from './pages/Profile'
import Workers from './pages/Workers'
import { Loading, Problem } from './ui/parts'
import { ApiError } from './client'

/** Pages for one kind of account. Others go to the login, and come back afterwards. */
function Only({ role, children }: { role: Role | 'any'; children: ReactNode }) {
  const { me } = useApp(), at = useLocation()
  if (me === undefined) return <Loading />
  if (!me) return <Navigate to={`/login?as=${role === 'company' ? 'company' : 'worker'}&next=${encodeURIComponent(at.pathname)}`} replace />
  return role !== 'any' && me.role !== role ? <Problem error={new ApiError('role')} /> : <>{children}</>
}

export default function Shell() {
  const { me, t, lang, setLang, refresh, toast, f } = useApp()
  const at = useLocation(), go = useNavigate()
  useEffect(() => { window.scrollTo(0, 0) }, [at.pathname])
  const out = async () => { await call('POST', '/logout').catch(() => undefined); await refresh(); go('/') }
  const other = me?.role === 'worker' ? 'company' : 'worker'
  const count = (n: number) => (n > 0 ? <b className="count">{f.n(n)}</b> : null)
  return (
    <>
      <a className="skip" href="#main">{t.skip}</a>
      {IS_DEMO && <aside className="demo"><p>{t.demoBar}</p><div>{me && <button onClick={async () => { await enterDemo(other); await refresh(); go(other === 'worker' ? '/jobs' : '/company') }}>{t.demoSwitch}</button>}<button onClick={() => void import('./demo/backend').then((d) => d.demoReset())}>{t.demoReset}</button></div></aside>}
      <header className="top">
        <Link to="/" className="logo"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 24a12 12 0 0 1 24 0Z" fill="#ff6a2b" stroke="#10292e" strokeWidth="2.5" /><path d="M13 12.5V7h6v5.5M2 24h28" stroke="#10292e" strokeWidth="2.5" fill="none" strokeLinecap="round" /></svg>Maallem<span lang="ar">معلم</span></Link>
        <nav aria-label={t.menu}>
          {me?.role !== 'company' && <NavLink to="/jobs">{t.jobs}</NavLink>}
          {me?.role === 'worker' && <NavLink to="/applications">{t.applications}{count(me.unread)}</NavLink>}
          {me?.role === 'company' && <><NavLink to="/company">{t.myJobs}</NavLink><NavLink to="/workers">{t.workers}</NavLink><NavLink to="/applications">{t.applications}{count(me.unread)}</NavLink></>}
          {me && <><NavLink to="/alerts">{t.alerts}{count(me.alerts)}</NavLink><NavLink to="/profile">{t.profile}</NavLink></>}
        </nav>
        <div className="side">
          <label><span className="hidden">{t.lang}</span><select value={lang} onChange={(e) => setLang(e.target.value as Lang)}><option value="en">English</option><option value="fr">Français</option><option value="ar">العربية</option></select></label>
          {me ? <button className="link" onClick={() => void out()}>{t.signOut}</button> : me === null && <Link className="button small" to="/login">{t.signIn}</Link>}
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/jobs/:id?" element={me?.role === 'company' ? <Navigate to="/company" replace /> : me === undefined ? <Loading /> : <Jobs />} />
          <Route path="/login" element={<Login mode="login" />} />
          <Route path="/join" element={<Login mode="join" />} />
          <Route path="/applications" element={<Only role="any"><Applications /></Only>} />
          <Route path="/applications/:id" element={<Only role="any"><ApplicationPage /></Only>} />
          <Route path="/alerts" element={<Only role="any"><Alerts /></Only>} />
          <Route path="/profile" element={<Only role="any"><Profile /></Only>} />
          <Route path="/company" element={<Only role="company"><MyJobs /></Only>} />
          <Route path="/company/new" element={<Only role="company"><JobForm /></Only>} />
          <Route path="/company/jobs/:id" element={<Only role="company"><Board /></Only>} />
          <Route path="/company/jobs/:id/edit" element={<Only role="company"><JobForm /></Only>} />
          <Route path="/workers" element={<Only role="company"><Workers /></Only>} />
          <Route path="*" element={<Problem error={new ApiError('notfound')} />} />
        </Routes>
      </main>
      <footer className="foot"><p>{t.footer} <a href="https://github.com/HichamEh/maallem">{t.source}</a></p></footer>
      <div className="toast" role="status">{toast && <p>{toast}</p>}</div>
    </>
  )
}
