import { env } from 'cloudflare:workers'
import { getChatGPTUser } from '../../chatgpt-auth'
import { bookSchema } from '../../../lib/book'
const send = (x: unknown, status = 200) =>
  Response.json(x, { status, headers: { 'cache-control': 'no-store' } })
export async function GET() {
  const u = await getChatGPTUser()
  if (!u || !env.DB) return send({ local: true }, 401)
  const data = await env.DB.prepare('SELECT version,payload FROM workspaces WHERE owner=?')
    .bind(u.userId)
    .first<{ version: number; payload: string }>()
  return send({ version: data?.version || 0, book: data ? JSON.parse(data.payload) : null })
}
export async function PUT(request: Request) {
  const u = await getChatGPTUser()
  if (!u || !env.DB) return send({ error: 'No session' }, 401)
  if (
    request.headers.get('origin') !== new URL(request.url).origin ||
    request.headers.get('content-type') !== 'application/json'
  )
    return send({ error: 'Invalid source' }, 403)
  const raw = await request.text()
  if (raw.length > 480000) return send({ error: 'Limit exceeded' }, 413)
  let json: any
  try {
    json = JSON.parse(raw)
  } catch {
    return send({ error: 'Invalid data' }, 400)
  }
  const payload = bookSchema.safeParse(json?.book),
    n = json?.version
  if (!Number.isSafeInteger(n) || n < 0 || !payload.success)
    return send({ error: 'Invalid workspace' }, 422)
  const s = JSON.stringify(payload.data)
  const sql =
    n === 0
      ? env.DB.prepare(
          'INSERT INTO workspaces (owner,version,updated,payload) VALUES (?,1,?,?) ON CONFLICT(owner) DO NOTHING',
        ).bind(u.userId, Date.now(), s)
      : env.DB.prepare(
          'UPDATE workspaces SET version=version+1, updated=?,payload=? WHERE owner=? AND version=?',
        ).bind(Date.now(), s, u.userId, n)
  const result = await sql.run()
  return result.meta.changes === 1
    ? send({ version: n + 1 })
    : send({ error: 'Newer saved revision exists. Reload before editing.' }, 409)
}
