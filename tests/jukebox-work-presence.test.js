import assert from 'node:assert/strict'
import { test } from 'node:test'

test('only the reporter can publish presence and public reads share a read-only snapshot', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 100_000 })
  const url = 'https://redis.example.com'
  const config = {
    JUKEBOX_WORK_TOKEN: 'reporter-secret',
    UPSTASH_REDIS_REST_URL: url,
    UPSTASH_REDIS_REST_TOKEN: 'write-token',
    UPSTASH_REDIS_REST_READ_ONLY_TOKEN: 'read-token',
  }
  let handler
  const originalDeno = globalThis.Deno
  globalThis.Deno = { env: { get: name => config[name] }, serve: callback => { handler = callback } }
  t.after(() => {
    if (originalDeno === undefined) delete globalThis.Deno
    else globalThis.Deno = originalDeno
  })
  await import('../supabase/functions/jukebox-work-presence/index.ts')

  let stored
  const commands = []
  t.mock.method(globalThis, 'fetch', async (endpoint, options) => {
    assert.equal(endpoint, url)
    const command = JSON.parse(options.body)
    commands.push(command)
    assert.equal(command[1], 'jukebox:work:active-until')
    if (command[0] === 'GET') {
      assert.equal(options.headers.Authorization, 'Bearer read-token')
      return Response.json({ result: stored ?? null })
    }
    assert.equal(options.headers.Authorization, 'Bearer write-token')
    if (command[0] === 'SET') {
      assert.deepEqual(command.slice(2), [String(Date.now() + 35_000), 'PX', 35_000])
      stored = command[2]
      return Response.json({ result: 'OK' })
    }
    assert.equal(command[0], 'DEL')
    stored = undefined
    return Response.json({ result: 1 })
  })

  const request = (method = 'GET', token = '') => handler(new Request('https://edge.example.com/status', {
    method, headers: { 'X-Jukebox-Work-Token': token },
  }))
  assert.equal((await request('POST')).status, 405)
  assert.equal((await request('PUT', 'invalid-token!!')).status, 401)
  assert.equal((await request('DELETE')).status, 401)
  assert.equal(commands.length, 0)

  const idle = await Promise.all([request(), request(), request()])
  for (const response of idle) assert.deepEqual(await response.json(), { working: false })
  assert.equal(commands.length, 1)

  assert.equal((await request('PUT', config.JUKEBOX_WORK_TOKEN)).status, 204)
  assert.deepEqual(await (await request()).json(), { working: true })
  t.mock.timers.tick(34_000)
  assert.deepEqual(await (await request()).json(), { working: true })
  t.mock.timers.tick(1_000)
  assert.deepEqual(await (await request()).json(), { working: false })
  assert.equal(commands.length, 4)

  assert.equal((await request('DELETE', config.JUKEBOX_WORK_TOKEN)).status, 204)
  assert.deepEqual(await (await request()).json(), { working: false })
  assert.deepEqual(commands.map(([command]) => command), ['GET', 'SET', 'GET', 'GET', 'DEL', 'GET'])
  delete config.UPSTASH_REDIS_REST_READ_ONLY_TOKEN
  assert.equal((await request()).status, 503)
  assert.equal(commands.length, 6)
})
