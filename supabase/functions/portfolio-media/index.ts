import { validMediaPath } from '../_shared/media-path.ts'

const imageTypes = new Set(['image/webp', 'image/png', 'image/jpeg', 'image/avif'])
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; sandbox",
}

Deno.serve(async request => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } })
  }

  const path = new URL(request.url).searchParams.get('path')
  if (!path || !validMediaPath(path)) return new Response(null, { status: 404, headers })

  const project = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!project || !anonKey) return new Response(null, { status: 503, headers })

  try {
    // Use the same low-privilege Storage download as a visitor. Storage RLS decides which paths are readable.
    const object = new URL(`/storage/v1/object/authenticated/media/${path}`, project)
    object.searchParams.set('cacheNonce', crypto.randomUUID())
    const upstream = await fetch(object, {
      method: request.method,
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    })
    const mime = upstream.headers.get('Content-Type')?.split(';', 1)[0]?.trim() ?? ''
    if (!upstream.ok || !imageTypes.has(mime)) {
      await upstream.body?.cancel()
      return new Response(null, { status: upstream.status >= 500 ? 502 : 404, headers })
    }
    return new Response(upstream.body, { headers: { ...headers, 'Content-Type': mime } })
  } catch {
    return new Response(null, { status: 502, headers })
  }
})
