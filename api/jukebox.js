import { randomUUID } from 'node:crypto'
import { runRedisCommand } from '../supabase/functions/_shared/jukebox-redis.js'

const clean = value => typeof value === 'string' ? value.trim().slice(0, 180) : ''
const freshFor = 5_000
const pending = { status: 503, retryAfter: 5 }
const unavailable = { status: 502 }
const stateKey = 'jukebox:spotify:state'
const leaseKey = 'jukebox:spotify:refresh'

// Read the current snapshot or claim the refresh in the same Redis operation.
const readOrClaim = `
  local snapshot = redis.call('GET', KEYS[1])
  if snapshot then return snapshot end
  if redis.call('SET', KEYS[2], ARGV[1], 'PX', 15000, 'NX') then return 1 end
  return 0
`
const publish = `
  if redis.call('GET', KEYS[2]) ~= ARGV[1] then return 0 end
  redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
  redis.call('DEL', KEYS[2])
  return 1
`

let cachedAccess
let cachedStatus
let loadingStatus

export function normalizePlayback(playback) {
  if (!playback?.device || playback.device.is_private_session !== false || playback.item?.type !== 'track') return null
  const title = clean(playback.item.name)
  const artists = Array.isArray(playback.item.artists) ? playback.item.artists : []
  const artist = clean(artists.map(item => clean(item?.name)).filter(Boolean).join(', '))
  const url = playback.item.external_urls?.spotify
  if (!title || !artist || typeof url !== 'string' || !/^https:\/\/open\.spotify\.com\/track\/[a-zA-Z0-9]{22}$/.test(url)) return null
  return { title, artist, playing: playback.is_playing === true, url }
}

function spotifyRetryAfter(response) {
  const seconds = Number(response.headers.get('Retry-After'))
  return seconds > 0 && Number.isSafeInteger(Date.now() + seconds * 1_000) ? seconds : 0
}

async function accessToken(clientId, refreshToken) {
  if (cachedAccess?.expiresAt > Date.now()) return cachedAccess.token
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: clientId, refresh_token: refreshToken }),
    signal: AbortSignal.timeout(4500),
  })
  if (!response.ok) {
    throw Object.assign(new Error('Spotify authorization unavailable'), { retryAfter: spotifyRetryAfter(response) })
  }
  const body = await response.json()
  if (typeof body.access_token !== 'string' || !body.access_token) throw new Error('Spotify token missing')
  cachedAccess = {
    token: body.access_token,
    expiresAt: Date.now() + Math.max(0, Number(body.expires_in || 0) - 60) * 1000,
  }
  return cachedAccess.token
}

async function refreshPlayback(clientId, refreshToken) {
  const token = await accessToken(clientId, refreshToken)
  const response = await fetch('https://api.spotify.com/v1/me/player', {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(4500),
  })
  if (response.status === 204) return { status: 204 }
  if (response.status === 401) cachedAccess = undefined
  if (!response.ok) return { ...unavailable, retryAfter: spotifyRetryAfter(response) }
  const track = normalizePlayback(await response.json())
  return track ? { status: 200, track } : { status: 204 }
}

async function readPlayback(redis, clientId, refreshToken) {
  const owner = randomUUID()
  const claim = await redis('EVAL', readOrClaim, 2, stateKey, leaseKey, owner)
  if (typeof claim === 'string') return JSON.parse(claim)
  if (claim === 0) return { ...pending, expiresAt: Date.now() + 1_000 }
  if (claim !== 1) throw new Error('Invalid Spotify refresh lease')

  const status = await refreshPlayback(clientId, refreshToken)
    .catch(error => ({ ...unavailable, retryAfter: error?.retryAfter }))
  const ttl = status.status === 502 ? Math.max(30, status.retryAfter || 0) * 1_000 : freshFor
  const snapshot = { ...status, expiresAt: Date.now() + ttl }
  const saved = await redis('EVAL', publish, 2, stateKey, leaseKey, owner, JSON.stringify(snapshot), ttl)
  return saved === 1 ? snapshot : { ...pending, expiresAt: Date.now() + 1_000 }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).end()
  }
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim()
  const refreshToken = process.env.SPOTIFY_REFRESH_TOKEN?.trim()
  if (!clientId || !refreshToken) return res.status(404).end()
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim() || process.env.KV_REST_API_URL?.trim()
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || process.env.KV_REST_API_TOKEN?.trim()
  if (!redisUrl || !redisToken) return res.status(502).end()

  if (!(cachedStatus?.expiresAt > Date.now())) {
    loadingStatus ??= readPlayback(runRedisCommand.bind(null, redisUrl, redisToken), clientId, refreshToken)
      .catch(() => ({ ...unavailable, expiresAt: Date.now() + 2_000 }))
      .then(status => { cachedStatus = status })
      .finally(() => { loadingStatus = undefined })
    await loadingStatus
  }
  const { status, track, expiresAt, retryAfter } = cachedStatus
  if (status === 503) res.setHeader('Retry-After', String(retryAfter))
  if (status !== 200) return res.status(status).end()
  const cdnTtl = Math.min(3, Math.floor((expiresAt - Date.now()) / 1_000))
  if (cdnTtl > 0) res.setHeader('Vercel-CDN-Cache-Control', `public, s-maxage=${cdnTtl}`)
  return res.status(200).json(track)
}
