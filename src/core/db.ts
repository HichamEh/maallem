export type Value = string | number | null
/** The few database calls the app needs. Node uses node:sqlite, the browser demo uses sql.js. */
export interface Db {
  all<T = Record<string, Value>>(sql: string, ...params: Value[]): T[]
  get<T = Record<string, Value>>(sql: string, ...params: Value[]): T | undefined
  run(sql: string, ...params: Value[]): number
  exec(sql: string): void
}

export function transaction<T>(db: Db, work: () => T): T {
  db.exec('BEGIN')
  try { const result = work(); db.exec('COMMIT'); return result } catch (error) { db.exec('ROLLBACK'); throw error }
}

export const SCHEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE COLLATE NOCASE, phone TEXT UNIQUE, password TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('worker','company')), name TEXT NOT NULL, created TEXT NOT NULL,
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (key TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS attempts_key ON attempts(key, at);
CREATE TABLE IF NOT EXISTS workers (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, trade TEXT, years INTEGER NOT NULL DEFAULT 0, city TEXT,
  radius INTEGER NOT NULL DEFAULT 50, rate REAL, available TEXT, about TEXT NOT NULL DEFAULT '', visible INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS worker_certs (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, code TEXT NOT NULL, expires TEXT, PRIMARY KEY (user_id, code)
);
CREATE TABLE IF NOT EXISTS worker_past (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, company TEXT NOT NULL, since TEXT NOT NULL, until TEXT
);
CREATE TABLE IF NOT EXISTS companies (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, company TEXT NOT NULL, city TEXT NOT NULL, size TEXT NOT NULL, ice TEXT NOT NULL, about TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, trade TEXT NOT NULL, city TEXT NOT NULL,
  contract TEXT NOT NULL, pay_min REAL NOT NULL, pay_max REAL NOT NULL CHECK (pay_max >= pay_min), start TEXT NOT NULL, positions INTEGER NOT NULL CHECK (positions > 0),
  years INTEGER NOT NULL DEFAULT 0, housing INTEGER NOT NULL DEFAULT 0, transport INTEGER NOT NULL DEFAULT 0, description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','paused','closed')), created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS jobs_open ON jobs(status, trade);
CREATE TABLE IF NOT EXISTS job_certs (job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, code TEXT NOT NULL, PRIMARY KEY (job_id, code));
CREATE TABLE IF NOT EXISTS saved (
  worker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, PRIMARY KEY (worker_id, job_id)
);
CREATE TABLE IF NOT EXISTS invites (
  worker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, created TEXT NOT NULL, PRIMARY KEY (worker_id, job_id)
);
CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, worker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'sent', message TEXT NOT NULL DEFAULT '', offer_pay REAL, offer_start TEXT, created TEXT NOT NULL, updated TEXT NOT NULL, UNIQUE (job_id, worker_id)
);
CREATE TABLE IF NOT EXISTS steps (
  id INTEGER PRIMARY KEY, application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE, status TEXT NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE, sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL, at TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS messages_app ON messages(application_id);
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, data TEXT NOT NULL, at TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS alerts_user ON alerts(user_id, read);
`
