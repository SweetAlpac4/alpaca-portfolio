type FrameCallback = (timestamp: DOMHighResTimeStamp) => void

let nextId = 0
let frame = 0
let pending = new Map<number, FrameCallback>()
let running = new Map<number, FrameCallback>()

function flush(timestamp: DOMHighResTimeStamp) {
  frame = 0
  const scheduled = pending
  pending = running
  running = scheduled
  for (const callback of running.values()) {
    try {
      callback(timestamp)
    } catch (error) {
      // Native rAF reports callback errors independently of the other callbacks.
      reportError(error)
    }
  }
  running.clear()
}

/** One native rAF per document or worker. Jobs scheduled during a flush run next frame. */
export function requestFrame(callback: FrameCallback) {
  const id = ++nextId
  pending.set(id, callback)
  if (!frame) frame = requestAnimationFrame(flush)
  return id
}

export function cancelFrame(id: number) {
  running.delete(id)
  if (!pending.delete(id) || pending.size || !frame) return
  cancelAnimationFrame(frame)
  frame = 0
}
