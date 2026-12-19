import assert from 'node:assert/strict'
import test from 'node:test'
import { cancelFrame, requestFrame } from '../src/lib/animationFrames.ts'

test('frame jobs share a native frame, support cancellation, and defer nested jobs', t => {
  const nativeFrames = new Map<number, FrameRequestCallback>()
  let nativeId = 0
  const oldRequest = globalThis.requestAnimationFrame
  const oldCancel = globalThis.cancelAnimationFrame
  t.after(() => {
    globalThis.requestAnimationFrame = oldRequest
    globalThis.cancelAnimationFrame = oldCancel
  })
  globalThis.requestAnimationFrame = callback => {
    const id = ++nativeId
    nativeFrames.set(id, callback)
    return id
  }
  globalThis.cancelAnimationFrame = id => { nativeFrames.delete(id) }
  function emit(timestamp: number) {
    const entry = nativeFrames.entries().next().value
    assert.ok(entry)
    nativeFrames.delete(entry[0])
    entry[1](timestamp)
  }

  const delivered: number[] = []
  requestFrame(now => {
    delivered.push(now)
    cancelFrame(cancelDuringFlush)
    requestFrame(next => delivered.push(next))
  })
  const cancelDuringFlush = requestFrame(() => assert.fail('cancelled job ran'))
  const removed = requestFrame(() => assert.fail('cancelled job ran'))
  cancelFrame(removed)
  assert.equal(nativeFrames.size, 1)

  emit(20)
  assert.deepEqual(delivered, [20])
  assert.equal(nativeFrames.size, 1)

  emit(40)
  assert.deepEqual(delivered, [20, 40])
  assert.equal(nativeFrames.size, 0)
  cancelFrame(requestFrame(() => assert.fail('cancelled job ran')))
  assert.equal(nativeFrames.size, 0)
})
