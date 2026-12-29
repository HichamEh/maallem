import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createApi } from '../core/api.ts'
import { fillSample } from '../core/sample.ts'
import { createApp } from './app.ts'
import { openDatabase } from './sqlite.ts'

const port = Number(process.env.PORT ?? 3000)
mkdirSync('data', { recursive: true })
const db = openDatabase(process.env.DATABASE ?? 'data/maallem.db')
if (process.env.SAMPLE !== 'no' && !db.get('SELECT 1 AS x FROM users')) {
  await fillSample(db)
  console.log('Added sample companies, jobs and workers.')
}
const dist = resolve('dist')
createApp(createApi(db), { secure: process.env.NODE_ENV === 'production', ...(existsSync(dist) ? { dist } : {}) }).listen(port, () => console.log(`Maallem is running on http://localhost:${port}`))
