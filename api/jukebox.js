const clean = value => typeof value === 'string' ? value.trim().slice(0, 180) : ''
let cachedAccess

export function normalizePlayback(playback) {
  if (!playback?.device || playback.device.is_private_session !== false || playback.item?.type !== 'track') return null
  const title = clean(playback.item.name)
  const artists = Array.isArray(playback.item.artists) ? playback.item.artists : []
  const artist = clean(artists.map(item => clean(item?.name)).filter(Boolean).join(', '))
  const url = playback.item.external_urls?.spotify
  if (!title || !artist || typeof url !== 'string' || !/^https:\/\/open\.spotify\.com\/track\/[a-zA-Z0-9]{22}$/.test(url)) return null
  return { title, artist, playing: playback.is_playing === true, url }
}

async function accessToken(clientId, refreshToken) {
  if (cachedAccess?.expiresAt > Date.now()) return cachedAccess.token
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: clientId, refresh_token: refreshToken }),
    signal: AbortSignal.timeout(4500),
  })
  if (!response.ok) throw new Error('Spotify authorization unavailable')
  const body = await response.json()
  if (typeof body.access_token !== 'string' || !body.access_token) throw new Error('Spotify token missing')
  cachedAccess = {
    token: body.access_token,
    expiresAt: Date.now() + Math.max(0, Number(body.expires_in || 0) - 60) * 1000,
  }
  return cachedAccess.token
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

  try {
    const token = await accessToken(clientId, refreshToken)
    const response = await fetch('https://api.spotify.com/v1/me/player', {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(4500),
    })
    if (response.status === 204) return res.status(204).end()
    if (response.status === 401) cachedAccess = undefined
    if (!response.ok) throw new Error('Spotify playback unavailable')
    const track = normalizePlayback(await response.json())
    // Do not cache the absence of playback or a private session on the CDN.
    if (!track) return res.status(204).end()
    res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=15')
    return res.status(200).json(track)
  } catch {
    return res.status(502).end()
  }
}
