import { readFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { PGlite } from '@electric-sql/pglite'
import { createApi, type Query } from './api.ts'

/** The real API on a throwaway Postgres in memory, for tests and local play. It can't reach production. */
export async function localApi() {
  const db = new PGlite()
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

