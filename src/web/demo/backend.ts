import initSqlJs, { type Database } from 'sql.js'
import wasm from 'sql.js/dist/sql-wasm.wasm?url'
import { createApi, type Api, type Request } from '../../core/api'
import { SCHEMA, type Db, type Value } from '../../core/db'
import { fillSample } from '../../core/sample'

// The demo runs the same API code as the server, on SQLite inside the browser.
const STORE = 'maallem-demo-1', TOKEN = 'maallem-demo-session', ROUNDS = 20_000

const idb = <T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  const open = indexedDB.open('maallem', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('files')
  open.onerror = () => reject(open.error)
  open.onsuccess = () => {
    const r = work(open.result.transaction('files', mode).objectStore('files'))
    r.onsuccess = () => { resolve(r.result); open.result.close() }
    r.onerror = () => reject(r.error)
  }
})

function wrap(file: Database): Db {
  const rows = <T>(sql: string, p: Value[]) => {
    const s = file.prepare(sql, p), out: T[] = []
    while (s.step()) out.push(s.getAsObject() as T)
    s.free()
    return out
  }
  return {
    all: (sql, ...p) => rows(sql, p),
    get: <T>(sql: string, ...p: Value[]) => rows<T>(sql, p)[0],
    run: (sql, ...p) => { file.run(sql, p); return rows<{ id: number }>('SELECT last_insert_rowid() AS id', [])[0]!.id },
    exec: (sql) => { file.exec(sql) }
  }
}

let ready: Promise<{ api: Api; save: () => void }> | undefined
async function start() {
  const SQL = await initSqlJs({ locateFile: () => wasm })
  const saved = await idb<Uint8Array | undefined>('readonly', (s) => s.get(STORE)).catch(() => undefined)
  const file = new SQL.Database(saved)
  const db = wrap(file)
  db.exec(SCHEMA)
  if (!saved) await fillSample(db, new Date(), ROUNDS)
  let timer = 0
  const save = () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => { const copy = file.export(); file.exec('PRAGMA foreign_keys = ON'); void idb('readwrite', (s) => s.put(copy, STORE)).catch(() => undefined) }, 250)
  }
  return { api: createApi(db, { passwordRounds: ROUNDS }), save }
}

const keep = { get: () => { try { return sessionStorage.getItem(TOKEN) } catch { return memory } }, set: (v: string | null) => { memory = v; try { if (v) sessionStorage.setItem(TOKEN, v); else sessionStorage.removeItem(TOKEN) } catch { /* memory only */ } } }
let memory: string | null = null

export async function demoCall(request: Request) {
  const { api, save } = await (ready ??= start())
  const r = await api({ ...request, token: keep.get() })
  if (r.session !== undefined) keep.set(r.session)
  if (request.method !== 'GET' || /messages$|applications\/\d+$/.test(request.path)) save()
  return { status: r.status, body: JSON.parse(JSON.stringify(r.body)) as unknown }
}
export async function demoReset() {
  keep.set(null)
  await idb('readwrite', (s) => s.delete(STORE)).catch(() => undefined)
  location.assign(import.meta.env.BASE_URL)
}
