import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const root = new URL('../', import.meta.url)
const read = path => readFileSync(new URL(path, root))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const manifest = JSON.parse(read('src/assets/room/manifest.json'))

test('room geometry and bake recipe match the committed illumination', () => {
  assert.equal(hash(read('src/lib/roomGeometry.ts')), manifest.geometrySha256, 'Room geometry changed: regenerate its lightmaps with scripts/room')
  assert.equal(hash(read('scripts/room/bake.py')), manifest.bakeSha256, 'Bake recipe changed: regenerate its lightmaps')
  assert.ok(manifest.vertices > 0 && manifest.vertices % 3 === 0)
})
for (const mode of ['day', 'night']) test(`${mode} illumination is intact and has the expected resolution`, () => {
  const bytes = read(`src/assets/room/${mode}.webp`)
  assert.equal(hash(bytes), manifest.maps[mode])
  assert.equal(bytes.subarray(0, 4).toString(), 'RIFF')
  assert.equal(bytes.subarray(8, 16).toString(), 'WEBPVP8L')
  assert.equal(bytes[20], 0x2f)
  const size = bytes.readUInt32LE(21)
  assert.equal((size & 0x3fff) + 1, manifest.size)
  assert.equal(((size >>> 14) & 0x3fff) + 1, manifest.size)
})

test('indexed mesh expands to the original baked triangles, UVs and atlas', async t => {
  const { createRoomGeometry } = await import('../src/lib/roomGeometry.ts')
  const { expand } = await import('../scripts/room/expand.mjs')
  let pixels
  t.after(() => { delete globalThis.document })
  globalThis.document = {
    createElement: () => ({ getContext: () => ({
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: image => { pixels = image.data },
    }) }),
  }
  const mesh = createRoomGeometry()
  assert.equal(mesh.visibleVertexCount, manifest.vertices)
  assert.equal(hash(expand(mesh.vertices, mesh.indices, 11)), '96dce6a909a4cfc30eee90c2508cd50e02797ce4a0c4abbfcb1d297fffd25026')
  assert.equal(hash(expand(mesh.lightUvs, mesh.indices.subarray(0, manifest.vertices), 2)), 'de4f128c11039bf10089a1fe7a54cc608731d0830dda801847d43aa5f38b4665')
  assert.equal(hash(pixels), 'cb0cdb2a8903c3a4cd84e10464e38f1473eeaf54f71b6e95f6bcd72f99b56d1b')
})
