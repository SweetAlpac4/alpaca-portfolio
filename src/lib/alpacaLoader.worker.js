import { requestFrame } from './animationFrames'
import { createAlpacaLoader } from './alpacaLoader'

let dispose
self.onmessage = ({ data }) => {
  if (data.type === 'start') {
    dispose?.()
    const canvas = data.canvas
    canvas.clientWidth = 200
    const motion = { matches: data.reduced, addEventListener() {}, removeEventListener() {} }
    try {
      dispose = createAlpacaLoader(canvas, { pixelRatio: data.pixelRatio, motion,
        onFirstFrame: () => requestFrame(() => self.postMessage({ type: 'ready' }))
      })
    } catch {
      self.postMessage({ type: 'error' })
    }
  }
}
