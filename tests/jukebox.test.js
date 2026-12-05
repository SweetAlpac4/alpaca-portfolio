import assert from 'node:assert/strict'
import { test } from 'node:test'
import handler, { normalizePlayback } from '../api/jukebox.js'

const sample = {
  device: { is_private_session: false, name: 'Private fixture data' },
  is_playing: true,
  item: { type: 'track', name: 'Usseewa', artists: [{ name: 'Ado' }], external_urls: { spotify: 'https://open.spotify.com/track/1234567890abcdefghijkl' } },
}

test('normalizes Spotify playback but never exposes devices or private session tracks', () => {
  const now = normalizePlayback(sample)
  assert.deepEqual(now, { title: 'Usseewa', artist: 'Ado', playing: true, url: sample.item.external_urls.spotify })
  assert.equal(normalizePlayback({ ...sample, is_playing: false }).playing, false)
  assert.equal(normalizePlayback({ ...sample, device: { is_private_session: true } }), null)
  assert.equal(normalizePlayback({ ...sample, device: {} }), null)
  assert.equal(normalizePlayback({ ...sample, item: { ...sample.item, external_urls: { spotify: 'https://example.com/' } } }), null)
  assert.equal(normalizePlayback(undefined), null)
})

test('refreshes only server credentials, sends a minimal payload, and returns 204 in a private session', async t => {
  let privateSession = false
  let refreshCount = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://accounts.spotify.com/api/token') {
      refreshCount++
      assert.equal(options.body.get('refresh_token'), 'fixture-refresh')
      assert.equal(options.body.get('client_id'), 'fixture-client')
      return { ok: true, json: async () => ({ access_token: 'fixture-access', expires_in: 3600 }) }
    }
    assert.equal(url, 'https://api.spotify.com/v1/me/player')
    assert.equal(options.headers.Authorization, 'Bearer fixture-access')
    return { ok: true, json: async () => ({ ...sample, device: { is_private_session: privateSession } }) }
  })
  const prior = { SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID, SPOTIFY_REFRESH_TOKEN: process.env.SPOTIFY_REFRESH_TOKEN }
  t.after(() => {
    for (const [key, value] of Object.entries(prior)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
  process.env.SPOTIFY_CLIENT_ID = 'fixture-client'
  delete process.env.SPOTIFY_REFRESH_TOKEN

  const response = () => ({ headers: {}, setHeader(k, v) { this.headers[k] = v }, status(code) { this.code = code; return this }, end() {}, json(data) { this.data = data } })
  const unconfigured = response()
  await handler({ method: 'GET' }, unconfigured)
  assert.equal(unconfigured.code, 404)
  process.env.SPOTIFY_REFRESH_TOKEN = 'fixture-refresh'
  const live = response()
  await handler({ method: 'GET', query: { user: 'ignored' } }, live)
  assert.equal(live.code, 200)
  assert.deepEqual(live.data, normalizePlayback(sample))
  assert.equal(live.headers['Cache-Control'], 'no-store')
  assert.equal(live.headers['Vercel-CDN-Cache-Control'], 'public, s-maxage=3')
  privateSession = true
  const hidden = response()
  await handler({ method: 'GET' }, hidden)
  assert.equal(hidden.code, 204)
  assert.equal(hidden.headers['Vercel-CDN-Cache-Control'], undefined)
  assert.equal(refreshCount, 1)
})
