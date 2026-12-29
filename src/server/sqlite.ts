import { DatabaseSync } from 'node:sqlite'
import { SCHEMA, type Db, type Value } from '../core/db.ts'

export function openDatabase(path: string): Db {
  const file = new DatabaseSync(path)
  file.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 4000;')
  file.exec(SCHEMA)
  const cache = new Map<string, ReturnType<DatabaseSync['prepare']>>()
  const ready = (sql: string) => {
    let s = cache.get(sql)
    if (!s) cache.set(sql, (s = file.prepare(sql)))
    return s
  }
  return {
    all: <T>(sql: string, ...p: Value[]) => ready(sql).all(...p) as T[],
    get: <T>(sql: string, ...p: Value[]) => ready(sql).get(...p) as T | undefined,
    run: (sql, ...p) => Number(ready(sql).run(...p).lastInsertRowid),
    exec: (sql) => file.exec(sql)
  }
}
