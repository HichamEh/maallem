import type { Cert, City, Contract, Status, Trade } from './catalog.ts'

export type Role = 'worker' | 'company'
export interface Me { id: number; email: string | null; phone: string | null; role: Role; name: string; unread: number; alerts: number; company?: string }
export interface HeldCert { code: Cert; expires: string | null }
export interface Past { title: string; company: string; from: string; to: string | null }
export interface WorkerProfile {
  trade: Trade | null; years: number; city: City | null; radius: number; rate: number | null; available: string | null
  phone: string; about: string; visible: boolean; certs: HeldCert[]; past: Past[]
}
export interface CompanyProfile { company: string; city: City; size: string; ice: string; about: string }
export interface Reason { key: 'trade' | 'certs' | 'distance' | 'years' | 'start'; points: number; max: number; missing?: Cert[]; expired?: Cert[]; km?: number }
export interface Match { score: number; reasons: Reason[] }
export interface Job {
  id: number; title: string; trade: Trade; city: City; contract: Contract; payMin: number; payMax: number; start: string; positions: number; years: number
  housing: boolean; transport: boolean; description: string; status: 'open' | 'paused' | 'closed'; created: string; certs: Cert[]
  company: { id: number; name: string; city: City; size: string; ice: string; about: string }
  match?: Match | null; saved?: boolean; applied?: { id: number; status: Status } | null; invited?: boolean
  counts?: Partial<Record<Status, number>>; hired?: number
}
export interface Step { status: Status; at: string; by: Role }
export interface Application {
  id: number; status: Status; message: string; created: string; updated: string; unread: number
  offer: { pay: number; start: string } | null
  job: { id: number; title: string; trade: Trade; city: City; company: string; start: string; payMin: number; payMax: number }
  worker: { id: number; name: string; profile: WorkerProfile; email?: string | null }
  match: Match; steps: Step[]
}
export interface Message { id: number; mine: boolean; body: string; at: string; read: boolean }
export interface Alert { id: number; kind: 'status' | 'applied' | 'invited' | 'message' | 'filled'; data: Record<string, string | number>; at: string; read: boolean }
export interface WorkerCard { id: number; name: string; profile: Omit<WorkerProfile, 'phone'>; match: Match | null; invited: boolean; applied: boolean }
