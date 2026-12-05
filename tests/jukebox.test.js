import assert from 'node:assert/strict'
import { test } from 'node:test'
import handler, { normalizeTrack } from '../api/jukebox.js'

const sample = {
  name: 'Sweden', artist: { '#text': 'C418' },
  '@attr': { nowplaying: 'true' },
  url: 'https://www.last.fm/music/C418/_/Sweden',
  image: [{ '#text': 'https://lastfm.freetls.fastly.net/i/u/64s/test.png' }],
}

test('normalizes live playback and rejects untrusted asset URLs', () => {
  assert.equal(normalizeTrack(sample).playing, true)
  assert.equal(normalizeTrack(sample).artist, 'C418')
  const previous = normalizeTrack({ ...sample, '@attr': undefined, url: 'https://example.com/', image: [{ '#text': 'javascript:alert(0)' }] })
  assert.deepEqual(previous, { title: 'Sweden', artist: 'C418', playing: false, url: null, image: null })
  assert.equal(normalizeTrack(undefined), null)
})

test('returns only the configured user’s current or recent track', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url.hostname, 'ws.audioscrobbler.com')
    assert.equal(url.searchParams.get('user'), 'demo-owner')
    assert.equal(url.searchParams.get('limit'), '1')
    return { ok: true, json: async () => ({ recenttracks: { track: [sample] } }) }
  })

  const originalUser = process.env.LASTFM_USERNAME
  const originalKey = process.env.LASTFM_API_KEY
  t.after(() => {
    if (originalUser === undefined) delete process.env.LASTFM_USERNAME
    else process.env.LASTFM_USERNAME = originalUser
    if (originalKey === undefined) delete process.env.LASTFM_API_KEY
    else process.env.LASTFM_API_KEY = originalKey
  })
  process.env.LASTFM_USERNAME = 'demo-owner'
  delete process.env.LASTFM_API_KEY
  const res = { setHeader() {}, status(code) { this.code = code; return this }, end() {}, json(data) { this.data = data } }
  await handler({ method: 'GET' }, res)
  assert.equal(res.code, 404)
  process.env.LASTFM_API_KEY = 'dummy-key'
  await handler({ method: 'GET', query: { user: 'not-the-owner' } }, res)
  assert.equal(res.code, 200)
  assert.deepEqual(res.data, normalizeTrack(sample))
})
