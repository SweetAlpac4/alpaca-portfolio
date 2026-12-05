const clean = value => typeof value === 'string' ? value.trim().slice(0, 180) : ''

function publicUrl(value, host, pathPrefix = '/') {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && url.host === host && !url.username && !url.password &&
        url.pathname.startsWith(pathPrefix)) return url.href
  } catch { /* missing or malformed URL */ }
  return null
}

export function normalizeTrack(track) {
  const title = clean(track?.name)
  const artist = clean(track?.artist?.['#text'])
  if (!title || !artist) return null
  const images = Array.isArray(track.image) ? [...track.image].reverse() : []
  return {
    title,
    artist,
    playing: track['@attr']?.nowplaying === 'true',
    url: publicUrl(track.url, 'www.last.fm', '/music/'),
    image: images.map(image => publicUrl(image?.['#text'], 'lastfm.freetls.fastly.net')).find(Boolean) ?? null,
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).end()
  }

  const username = process.env.LASTFM_USERNAME?.trim()
  const apiKey = process.env.LASTFM_API_KEY?.trim()
  if (!username || !apiKey) {
    res.setHeader('Cache-Control', 'public, max-age=60')
    return res.status(404).end()
  }

  const url = new URL('https://ws.audioscrobbler.com/2.0/')
  url.search = new URLSearchParams({
    method: 'user.getrecenttracks',
    user: username,
    api_key: apiKey,
    format: 'json',
    limit: '1',
  }).toString()

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(4500) })
    if (!response.ok) throw new Error('Last.fm unavailable')
    const payload = await response.json()
    if (!Array.isArray(payload?.recenttracks?.track)) throw new Error('Unexpected Last.fm response')
    const track = normalizeTrack(payload.recenttracks.track[0])
    res.setHeader('Cache-Control', 'public, s-maxage=30')
    return track ? res.status(200).json(track) : res.status(204).end()
  } catch {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(502).end()
  }
}
