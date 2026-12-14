import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mediaObjectPath, mediaReference, publishedMediaUrl } from '../src/lib/mediaUrl.ts'

const project = 'https://example.supabase.co'
const object = 'projects/photo.webp'
const fromStorage = `${project}/storage/v1/object/public/media/${object}`

test('rewrites only managed references to the publication-checked endpoint', () => {
  const url = `${project}/functions/v1/portfolio-media?path=projects%2Fphoto.webp`
  assert.equal(mediaObjectPath(fromStorage, project), object)
  assert.equal(publishedMediaUrl(fromStorage, `${project}/`), url)
  assert.equal(publishedMediaUrl(mediaReference(object), project), url)
  assert.equal(publishedMediaUrl('/img/example.webp', project), '/img/example.webp')
  assert.equal(publishedMediaUrl('https://another.example/media/photo.webp', project), 'https://another.example/media/photo.webp')
  assert.equal(mediaObjectPath('/portfolio-media/projects/../photo.webp', project), null)
  assert.equal(mediaObjectPath(fromStorage.replace('example', 'other'), project), null)
})

test('public media downloads use only a fixed Storage route and the anon credential', async t => {
  const previousDeno = globalThis.Deno
  let handler
  globalThis.Deno = {
    env: { get: key => ({ SUPABASE_URL: project, SUPABASE_ANON_KEY: 'anon-fixture' })[key] },
    serve: callback => { handler = callback },
  }
  t.after(() => {
    if (previousDeno === undefined) delete globalThis.Deno
    else globalThis.Deno = previousDeno
  })
  await import('../supabase/functions/portfolio-media/index.ts')

  let status = 200
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    calls++
    assert.equal(input.origin, project)
    assert.equal(input.pathname, `/storage/v1/object/authenticated/media/${object}`)
    assert.ok(input.searchParams.get('cacheNonce'))
    assert.equal(options.headers.Authorization, 'Bearer anon-fixture')
    return new Response(options.method === 'HEAD' ? null : 'fixture image', { status, headers: { 'Content-Type': 'image/webp' } })
  })

  const endpoint = `${project}/functions/v1/portfolio-media`
  const get = (path, method = 'GET') => handler(new Request(`${endpoint}?path=${encodeURIComponent(path)}`, { method }))
  assert.equal((await get('../outside.webp')).status, 404)
  assert.equal((await get('projects/photo.webp\n')).status, 404)
  assert.equal((await get(object, 'POST')).status, 405)
  assert.equal(calls, 0)

  const allowed = await get(object)
  assert.equal(allowed.status, 200)
  assert.equal(allowed.headers.get('Cache-Control'), 'no-store')
  assert.equal(await allowed.text(), 'fixture image')
  assert.equal((await get(object, 'HEAD')).status, 200)
  status = 403
  assert.equal((await get(object)).status, 404)
})
