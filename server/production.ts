import { neon } from '@neondatabase/serverless'
import { createApi } from './api.ts'

let api: ReturnType<typeof createApi> | undefined

/** What every file in api/ exports. Connects on the first request, so a build needs no database. */
export function handle(request: Request) {
  if (!api) {
    const sql = neon(process.env.DATABASE_URL!)
    api = createApi({ query: (text, params) => sql.query(text, params), secret: process.env.LEADERBOARD_SECRET! })
  }
  return api(request)
}
