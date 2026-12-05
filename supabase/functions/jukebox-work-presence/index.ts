import { timingSafeEqual } from 'node:crypto'

const ttl = 35_000
const encoder = new TextEncoder()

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

  const project = Deno.env.get('SUPABASE_URL')
  const databaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!project || !databaseKey) return new Response(null, { status: 503, headers })

  const endpoint = new URL('/rest/v1/jukebox_work_presence', project)
  endpoint.searchParams.set('singleton', 'eq.true')
  const databaseHeaders = { apikey: databaseKey, Authorization: `Bearer ${databaseKey}` }

  try {
    if (method === 'GET') {
      endpoint.searchParams.set('select', 'singleton')
      endpoint.searchParams.set('active_until', `gt.${new Date().toISOString()}`)
      const response = await fetch(endpoint, { headers: databaseHeaders, signal: AbortSignal.timeout(4_000) })
      if (!response.ok) return new Response(null, { status: 502, headers })
      const rows = await response.json()
      return Response.json({ working: Array.isArray(rows) && rows.length !== 0 }, { headers })
    }

    const activeUntil = new Date(Date.now() + (method === 'PUT' ? ttl : 0)).toISOString()
    const response = await fetch(endpoint, {
      method: 'PATCH',
      headers: { ...databaseHeaders, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ active_until: activeUntil }),
      signal: AbortSignal.timeout(4_000),
    })
    return new Response(null, { status: response.ok ? 204 : 502, headers })
  } catch {
    return new Response(null, { status: 502, headers })
  }
})
