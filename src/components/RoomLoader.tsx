import { useEffect, useRef } from 'react'
import poster from '../assets/room/loader-poster.png'
import { createAlpacaLoader } from '../lib/alpacaLoader'

export function RoomLoader() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const container = host.current
    if (!container) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let cleanup = () => {}
    let active = true
    function start() {
      cleanup()
      container!.dataset.ready = 'false'
      if (!active || document.hidden) return
      // Fresh canvas also makes StrictMode and transfer-to-worker cleanup safe.
      const canvas = document.createElement('canvas')
      canvas.className = 'room-hop-loader__scene'
      container!.replaceChildren(canvas)
      const fallback = () => {
        const replacement = document.createElement('canvas')
        replacement.className = canvas.className
        container!.replaceChildren(replacement)
        cleanup = createAlpacaLoader(replacement, { onFirstFrame: () => { container!.dataset.ready = 'true' } })
        container!.dataset.renderer = 'main'
      }
      if ('transferControlToOffscreen' in canvas && typeof Worker !== 'undefined') {
        try {
          const worker = new Worker(new URL('../lib/alpacaLoader.worker.js', import.meta.url), { type: 'module' })
          const offscreen = canvas.transferControlToOffscreen()
          cleanup = () => worker.terminate()
          const failed = () => { worker.terminate(); if (active) fallback() }
          worker.onerror = failed
          worker.onmessage = event => {
            if (event.data.type === 'error') failed()
            else if (event.data.type === 'ready') {
              container!.dataset.renderer = 'worker'
              container!.dataset.ready = 'true'
            }
          }
          worker.postMessage({ type: 'start', canvas: offscreen, reduced: motion.matches, pixelRatio: devicePixelRatio }, [offscreen])
        } catch { cleanup(); fallback() }
      } else fallback()
    }
    start()
    motion.addEventListener('change', start)
    document.addEventListener('visibilitychange', start)
    return () => {
      active = false
      cleanup()
      motion.removeEventListener('change', start)
      document.removeEventListener('visibilitychange', start)
      container.replaceChildren()
    }
  }, [])
  return <div className="room-hop-loader" aria-hidden="true">
    <div className="room-hop-loader__visual">
      <img className="room-hop-loader__poster" src={poster} width={200} height={200} alt="" loading="eager" fetchPriority="high" />
      <div ref={host} className="room-hop-loader__canvas-host" />
    </div>
    <span className="room-hop-loader__brand">alpaca &amp; co.</span>
    <span className="room-hop-loader__dots"><i /><i /><i /></span>
  </div>
}
