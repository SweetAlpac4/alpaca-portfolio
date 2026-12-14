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

test('shares playback, idle, and upstream failures across instances and coalesces refreshes', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 100_000 })
  const { default: otherInstance } = await import('../api/jukebox.js?second-instance')
  const { default: coldInstance } = await import('../api/jukebox.js?cold-instance')
  let playbackStatus = 200
  let playbackCount = 0
  let refreshCount = 0
  let snapshot
  let lease
  let redisAvailable = true
  let waitForPlayback
  let playbackStarted
  const started = new Promise(resolve => { playbackStarted = resolve })
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://redis.example.com') {
      assert.equal(options.headers.Authorization, 'Bearer fixture-redis')
      if (!redisAvailable) return new Response(null, { status: 503 })
      const [command, script, keys, stateKey, leaseKey, owner, value, ttl] = JSON.parse(options.body)
      assert.equal(command, 'EVAL')
      assert.equal(keys, 2)
      assert.equal(stateKey, 'jukebox:spotify:state')
      assert.equal(leaseKey, 'jukebox:spotify:refresh')
      if (script.includes("'NX'")) {
        if (snapshot?.expiresAt > Date.now()) return Response.json({ result: snapshot.value })
        if (lease) return Response.json({ result: 0 })
        lease = owner
        return Response.json({ result: 1 })
      }
      assert.equal(lease, owner)
      snapshot = { value, expiresAt: Date.now() + ttl }
      lease = undefined
      return Response.json({ result: 1 })
    }
    if (url === 'https://accounts.spotify.com/api/token') {
      refreshCount++
      assert.equal(options.body.get('refresh_token'), 'fixture-refresh')
      assert.equal(options.body.get('client_id'), 'fixture-client')
      return { ok: true, json: async () => ({ access_token: 'fixture-access', expires_in: 3600 }) }
    }
    assert.equal(url, 'https://api.spotify.com/v1/me/player')
    assert.equal(options.headers.Authorization, 'Bearer fixture-access')
    playbackCount++
    playbackStarted()
    await waitForPlayback
    if (playbackStatus === 429) return new Response(null, { status: 429, headers: { 'Retry-After': '45' } })
    if (playbackStatus === 204) return new Response(null, { status: 204 })
    return Response.json({ ...sample, device: { is_private_session: playbackStatus === 'private' } })
  })
  const config = {
    SPOTIFY_CLIENT_ID: 'fixture-client', SPOTIFY_REFRESH_TOKEN: 'fixture-refresh',
    UPSTASH_REDIS_REST_URL: 'https://redis.example.com', UPSTASH_REDIS_REST_TOKEN: 'fixture-redis',
  }
  const prior = Object.fromEntries(Object.keys(config).map(key => [key, process.env[key]]))
  t.after(() => {
    for (const [key, value] of Object.entries(prior)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
  Object.assign(process.env, config)
  delete process.env.SPOTIFY_REFRESH_TOKEN

  const response = () => ({ headers: {}, setHeader(k, v) { this.headers[k] = v }, status(code) { this.code = code; return this }, end() {}, json(data) { this.data = data } })
  const unconfigured = response()
  await handler({ method: 'GET' }, unconfigured)
  assert.equal(unconfigured.code, 404)
  process.env.SPOTIFY_REFRESH_TOKEN = 'fixture-refresh'
  let finishPlayback
  waitForPlayback = new Promise(resolve => { finishPlayback = resolve })
  const live = response()
  const request = handler({ method: 'GET', query: { user: 'ignored' } }, live)
  await started
  const duplicate = response()
  const coalesced = handler({ method: 'GET' }, duplicate)
  const busy = response()
  await otherInstance({ method: 'GET' }, busy)
  assert.equal(busy.code, 503)
  assert.equal(busy.headers['Retry-After'], '5')
  finishPlayback()
  await Promise.all([request, coalesced])
  assert.equal(live.code, 200)
  assert.equal(duplicate.code, 200)
  assert.deepEqual(live.data, normalizePlayback(sample))
  assert.equal(live.headers['Cache-Control'], 'no-store')
  assert.equal(live.headers['Vercel-CDN-Cache-Control'], 'public, s-maxage=3')
  assert.equal(playbackCount, 1)

  t.mock.timers.tick(5_000)
  playbackStatus = 'private'
  const hidden = response()
  await handler({ method: 'GET' }, hidden)
  assert.equal(hidden.code, 204)
  assert.equal(hidden.headers['Vercel-CDN-Cache-Control'], undefined)
  const cachedHidden = response()
  await coldInstance({ method: 'GET' }, cachedHidden)
  assert.equal(cachedHidden.code, 204)
  assert.equal(playbackCount, 2)

  t.mock.timers.tick(5_000)
  playbackStatus = 204
  const idle = response()
  await handler({ method: 'GET' }, idle)
  assert.equal(idle.code, 204)
  const cachedIdle = response()
  await otherInstance({ method: 'GET' }, cachedIdle)
  assert.equal(cachedIdle.code, 204)
  assert.equal(playbackCount, 3)

  t.mock.timers.tick(5_000)
  playbackStatus = 429
  const failed = response()
  await handler({ method: 'GET' }, failed)
  assert.equal(failed.code, 502)
  t.mock.timers.tick(44_000)
  const backedOff = response()
  await otherInstance({ method: 'GET' }, backedOff)
  assert.equal(backedOff.code, 502)
  assert.equal(playbackCount, 4)

  t.mock.timers.tick(1_000)
  redisAvailable = false
  const redisDown = response()
  await coldInstance({ method: 'GET' }, redisDown)
  assert.equal(redisDown.code, 502)
  assert.equal(playbackCount, 4)
  assert.equal(refreshCount, 1)
})
