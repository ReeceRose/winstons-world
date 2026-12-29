import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { PGlite } from '@electric-sql/pglite'
import { createApi, type Query } from './api.ts'

/** Only one process may use the files at a time. */
function claim(dir: string) {
  mkdirSync(dir, { recursive: true })
  const lock = `${dir}/lock`
  try {
    const pid = Number(readFileSync(lock, 'utf8'))
    if (pid !== process.pid) { process.kill(pid, 0); return false }
  } catch { /* No lock, or the process that held it has gone. */ }
  writeFileSync(lock, String(process.pid))
  return true
}

async function open(dir?: string) {
  if (dir) {
    try {
      if (claim(dir)) return await PGlite.create(`${dir}/db`)
      console.warn('Another dev server is using the saved leaderboard, so this one starts empty.')
    } catch (e) { console.warn(`Couldn’t open the leaderboard in ${dir}, so this one starts empty.`, e) }
  }
  return PGlite.create()
}

/** Vite loads this file afresh when it restarts itself, but the open database has to carry on. */
const kept = globalThis as { leaderboards?: Map<string, Promise<PGlite>> }

/**
 * The real API on a local Postgres, for tests and local play. It can't reach
 * production. In memory, unless given a folder to keep it in.
 */
export async function localApi(dir?: string) {
  const all = (kept.leaderboards ??= new Map<string, Promise<PGlite>>())
  const opening = (dir && all.get(dir)) || open(dir)
  if (dir) all.set(dir, opening)
  const db = await opening
  await db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
  const query: Query = async (sql, params) => (await db.query<Record<string, any>>(sql, params)).rows
  return { api: createApi({ query, secret: 'local' }), query, close: () => db.close() }
}

/** Lets Node's own server, which Vite uses, answer with the API. */
export async function respond(api: (r: Request) => Promise<Response>, req: IncomingMessage, res: ServerResponse) {
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
  headers.set('x-real-ip', headers.get('x-forwarded-for') ?? req.socket.remoteAddress ?? 'local')
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
  const answer = await api(new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method, headers, ...(hasBody ? { body: req as unknown as ReadableStream, duplex: 'half' } : {}),
  } as RequestInit))
  res.writeHead(answer.status, Object.fromEntries(answer.headers))
  res.end(await answer.text())
}

