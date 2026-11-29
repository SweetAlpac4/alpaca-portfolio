import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compressImage } from '../src/lib/imageCompression.ts'

test('decoded bitmaps are closed on success, missing context, draw failure and encoder failure', async () => {
  const originalBitmap = globalThis.createImageBitmap
  const originalDocument = globalThis.document
  try {
    for (const scenario of ['ok', 'context', 'create', 'draw', 'encoder']) {
      let closed = 0
      const bitmap = { width: 3200, height: 1600, close: () => closed++ }
      const canvas = { width: 0, height: 0,
        getContext: () => scenario === 'context' ? null : { drawImage: () => { if (scenario === 'draw') throw new Error('draw failed') } },
        toBlob: callback => { assert.equal(closed, 1); callback(scenario === 'encoder' ? null : new Blob(['image'])) },
      }
      globalThis.createImageBitmap = async () => bitmap
      globalThis.document = { createElement: () => { if (scenario === 'create') throw new Error('no canvas'); return canvas } }
      if (scenario === 'ok') assert.ok(await compressImage({}) instanceof Blob)
      else await assert.rejects(() => compressImage({}))
      assert.equal(closed, 1, scenario)
      if (scenario !== 'create') {
        assert.equal(canvas.width, 1600)
        assert.equal(canvas.height, 800)
      }
    }
  } finally {
    globalThis.createImageBitmap = originalBitmap
    globalThis.document = originalDocument
  }
})
