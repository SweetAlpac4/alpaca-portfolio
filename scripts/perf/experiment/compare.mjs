// Replace only grid connectivity in a temporary copy of the indexed TypeScript mesh.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { pathToFileURL } from 'node:url'

const bytes = readFileSync(process.argv[2])
const path = pathToFileURL(process.argv[3] ?? 'src/lib/roomGeometry.ts')
const reference = await import(path)
const source = readFileSync(path, 'utf8')
const start = source.indexOf('    for (let i = 0; i < rows - 1;')
const end = source.indexOf('\n  }', start)
assert(start > 0 && end > start)
const variant = (source.slice(0, start) + `
    if (cursor >= inputs.length) throw Error('Too many grids')
    inputs[cursor++] = base
    inputs[cursor++] = rows
    inputs[cursor++] = columns
    inputs[cursor++] = count
    count += (rows - 1) * (columns - 1) * 6` + source.slice(end))
  .replace('function createRoomGeometry()', 'function createRoomGeometry({inputs, indices, generate})')
  .replace('const indices = new Uint32Array(380_000)', 'let cursor = 0')
  .replace('indices: indices.subarray', 'indices: (generate(cursor / 4), indices).subarray')
const candidate = await import('data:text/javascript;base64,' + Buffer.from(stripTypeScriptTypes(variant)).toString('base64'))
globalThis.document = { createElement: () => ({ getContext: () => ({
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  putImageData() {},
}) }) }
const started = performance.now()
const { instance: { exports: wasm } } = await WebAssembly.instantiate(bytes)
const inputs = new Uint32Array(wasm.memory.buffer, wasm.grids(), 4096 * 4)
const indices = new Uint32Array(wasm.memory.buffer, wasm.indices(), 380000)
const result = { initMs: performance.now() - started, binaryBytes: bytes.length,
  wasmMemory: wasm.memory.buffer.byteLength, tsIndexCapacity: indices.byteLength, trials: [] }
for (let trial = 0; trial < 11; trial++) {
  const sample = {}
  for (const useWasm of trial % 2 ? [true, false] : [false, true]) {
    const start = performance.now()
    if (useWasm) {
      candidate.createRoomGeometry({ inputs, indices, generate(n) {
        const start = performance.now()
        wasm.generate(n)
        sample.kernelMs = performance.now() - start
      } })
      sample.wasmMeshMs = performance.now() - start
    } else {
      const mesh = reference.createRoomGeometry()
      sample.tsMeshMs = performance.now() - start
      result.count = mesh.indices.length
      if (!trial) result.expected = mesh.indices
    }
  }
  assert.deepEqual(indices.subarray(0, result.count), result.expected)
  result.trials.push(sample)
}
delete result.expected
console.log(JSON.stringify(result, null, 2))
