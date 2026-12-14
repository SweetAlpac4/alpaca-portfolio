import { timingSafeEqual } from 'node:crypto'
import { runRedisCommand } from '../_shared/jukebox-redis.js'

const ttl = 35_000
const key = 'jukebox:work:active-until'
const encoder = new TextEncoder()
let cachedRead: { expiresAt: number; activeUntil: Promise<number> } | undefined

Deno.serve(async request => {
  const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }
  const { method } = request
  if (method !== 'GET' && method !== 'PUT' && method !== 'DELETE') {
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, PUT, DELETE' } })
  }

  if (method !== 'GET') {
    const token = Deno.env.get('JUKEBOX_WORK_TOKEN')
    const provided = encoder.encode(request.headers.get('X-Jukebox-Work-Token') ?? '')
    const expected = encoder.encode(token ?? '')
    if (!token || provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      return new Response(null, { status: 401, headers })
    }
  }

  const redisUrl = Deno.env.get('UPSTASH_REDIS_REST_URL')?.trim()
  const redisToken = Deno.env.get(method === 'GET'
    ? 'UPSTASH_REDIS_REST_READ_ONLY_TOKEN'
    : 'UPSTASH_REDIS_REST_TOKEN')?.trim()
  if (!redisUrl || !redisToken) return new Response(null, { status: 503, headers })

  try {
    if (method === 'GET') {
      if (!cachedRead || cachedRead.expiresAt <= Date.now()) {
        cachedRead = {
          expiresAt: Date.now() + 2_000,
          activeUntil: runRedisCommand(redisUrl, redisToken, 'GET', key).then(Number),
        }
      }
      const activeUntil = await cachedRead.activeUntil
      return Response.json({ working: activeUntil > Date.now() }, { headers })
    }

    if (method === 'PUT') {
      await runRedisCommand(redisUrl, redisToken, 'SET', key, String(Date.now() + ttl), 'PX', ttl)
    } else {
      await runRedisCommand(redisUrl, redisToken, 'DEL', key)
    }
    cachedRead = undefined
    return new Response(null, { status: 204, headers })
  } catch {
    return new Response(null, { status: 502, headers })
  }
})
