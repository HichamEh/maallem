import { distanceKm, RELATED, type Cert, type City, type Trade } from './catalog.ts'
import type { HeldCert, Match, Reason } from './types.ts'

interface Needs { trade: Trade; city: City; certs: Cert[]; years: number; start: string }
interface Has { trade: Trade | null; city: City | null; radius: number; certs: HeldCert[]; years: number; available: string | null }

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86400000

/**
 * Scores how well a worker fits a job, out of 100, and says why.
 * It only looks at things that matter on site. Name, age and origin are never used.
 */
export function match(job: Needs, worker: Has): Match {
  const reasons: Reason[] = []
  reasons.push({ key: 'trade', max: 40, points: worker.trade === job.trade ? 40 : worker.trade && RELATED[job.trade]?.includes(worker.trade) ? 18 : 0 })

  // A certificate counts only if it is still valid on the first day of work.
  const missing: Cert[] = [], expired: Cert[] = []
  for (const code of job.certs) {
    const held = worker.certs.find((c) => c.code === code)
    if (!held) missing.push(code)
    else if (held.expires && held.expires < job.start) expired.push(code)
  }
  const valid = job.certs.length - missing.length - expired.length
  reasons.push({ key: 'certs', max: 25, points: job.certs.length ? Math.round((25 * valid) / job.certs.length) : 25, missing, expired })

  if (worker.city) {
    const km = distanceKm(worker.city, job.city)
    // Full points inside the worker's radius, then fewer until twice the radius.
    const points = km <= worker.radius ? 15 : Math.max(0, Math.round(15 * (1 - (km - worker.radius) / Math.max(worker.radius, 1))))
    reasons.push({ key: 'distance', max: 15, points, km })
  } else reasons.push({ key: 'distance', max: 15, points: 0 })

  reasons.push({ key: 'years', max: 10, points: worker.years >= job.years ? 10 : Math.round((10 * worker.years) / job.years) })
  const late = worker.available ? Math.max(0, days(job.start, worker.available)) : 0
  reasons.push({ key: 'start', max: 10, points: late === 0 ? 10 : late <= 14 ? 5 : 0 })
  return { score: reasons.reduce((sum, r) => sum + r.points, 0), reasons }
}
