import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ENTRY_ASSET_COUNT, preloadEntryAssets } from '../src/lib/preload.ts'

test('loading counts real asset completion, settles failures, and ignores aborted callbacks', async () => {
  const originalImage = globalThis.Image, originalDocument = globalThis.document
  try {
    const images = []
    let finishFonts
    globalThis.Image = class {
      onload = null
      onerror = null
      src = ''
      constructor() { images.push(this) }
      decode() { return Promise.resolve() }
      removeAttribute() { this.src = '' }
    }
    globalThis.document = { fonts: { load: () => new Promise(resolve => { finishFonts = resolve }) } }
    const progress = []
    const controller = new AbortController()
    preloadEntryAssets((done, failed) => progress.push([done, failed]), controller.signal)
    assert.equal(progress.length, 0, 'progress cannot advance on elapsed time alone')
    images[0].onload()
    await Promise.resolve()
    assert.deepEqual(progress.at(-1), [1, 0])
    images[1].onerror()
    assert.deepEqual(progress.at(-1), [2, 1])
    const pendingImage = images[2].onload
    controller.abort()
    pendingImage()
    finishFonts([{}])
    await Promise.resolve()
    await Promise.resolve()
    assert.equal(progress.length, 2, 'unmounted loading screen cannot receive late updates')

    images.length = 0
    globalThis.document = { fonts: { load: () => Promise.resolve([{}]) } }
    const all = []
    preloadEntryAssets((done, failed) => all.push([done, failed]), new AbortController().signal)
    for (const image of images) image.onload()
    await Promise.resolve()
    await Promise.resolve()
    assert.deepEqual(all.at(-1), [ENTRY_ASSET_COUNT, 0])
  } finally {
    globalThis.Image = originalImage
    globalThis.document = originalDocument
  }
})
