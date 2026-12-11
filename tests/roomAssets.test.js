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
  const bytes = read(`src/assets/room/${mode}.png`)
  assert.equal(hash(bytes), manifest.maps[mode])
  assert.equal(bytes.subarray(1,4).toString(), 'PNG')
  assert.equal(bytes.readUInt32BE(16), manifest.size)
  assert.equal(bytes.readUInt32BE(20), manifest.size)
})
