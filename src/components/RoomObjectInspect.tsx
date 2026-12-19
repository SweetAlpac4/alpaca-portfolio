import { requestFrame, cancelFrame } from '../lib/animationFrames'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLang } from '../i18n'
import type { RoomHotspot } from '../lib/roomHotspots'
import { createRoomObjectRenderer } from '../lib/roomObjectRenderer'
import './RoomObjectInspect.css'

type Props = { object: RoomHotspot; onClose: () => void }

export function RoomObjectInspect({ object, onClose }: Props) {
  const { t } = useLang()
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const dismissStarted = useRef(false)
  const [unavailable, setUnavailable] = useState(false)
  const [closing, setClosing] = useState(false)

  function dismiss() {
    if (closing) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) onClose()
    else setClosing(true)
  }

  useEffect(() => {
    if (!closing) return
    // Also finish if animation events are interrupted by a tab or preference change.
    const timer = window.setTimeout(onClose, 260)
    return () => window.clearTimeout(timer)
  }, [closing, onClose])

  useLayoutEffect(() => {
    const element = dialog.current
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    element?.showModal()
    element?.focus({ preventScroll: true })
    return () => {
      element?.close()
      opener?.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    const gl = element.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
    if (!gl) { setUnavailable(true); return }
    let mesh: ReturnType<typeof createRoomObjectRenderer>
    try { mesh = createRoomObjectRenderer(gl, object.createGeometry(), requestDraw) }
    catch { setUnavailable(true); return }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, previous = 0, angle = -.35, disposed = false
    function requestDraw() {
      if (!frame && !disposed && !document.hidden) frame = requestFrame(draw)
    }
    function draw(now: number) {
      frame = 0
      if (disposed || !gl || !element) return
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      const width = Math.max(1, Math.round(element.clientWidth * ratio)), height = Math.max(1, Math.round(element.clientHeight * ratio))
      if (element.width !== width || element.height !== height) { element.width = width; element.height = height }
      if (!motion.matches && previous) angle += Math.min(now - previous, 50) * Math.PI * 2 / 35000
      previous = now
      // Orthographic studio view, tipped down slightly so the pot and leaves have depth.
      const aspect = width / height, vertical = Math.max(object.preview.extent, .65 / aspect), c = Math.cos(.13), s = Math.sin(.13)
      const center = object.preview.centerY
      const matrix = new Float32Array([
        1/(vertical*aspect),0,0,0,
        0,c/vertical,-s/5,0,
        0,-s/vertical,-c/5,0,
        0,-center*c/vertical,center*s/5,1,
      ])
      gl.viewport(0,0,width,height)
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      mesh.draw(matrix,[0,0,0],1,angle)
      if (!motion.matches) requestDraw()
    }
    const visibility = () => {
      previous = 0
      if (document.hidden) { cancelFrame(frame); frame = 0 }
      else requestDraw()
    }
    const motionChanged = () => { previous = 0; requestDraw() }
    const contextLost = (event: Event) => { event.preventDefault(); disposed = true; cancelFrame(frame); setUnavailable(true) }
    const observer = new ResizeObserver(requestDraw)
    observer.observe(element)
    document.addEventListener('visibilitychange', visibility)
    motion.addEventListener('change', motionChanged)
    element.addEventListener('webglcontextlost', contextLost)
    requestDraw()
    return () => {
      disposed = true
      cancelFrame(frame)
      observer.disconnect()
      document.removeEventListener('visibilitychange', visibility)
      motion.removeEventListener('change', motionChanged)
      element.removeEventListener('webglcontextlost', contextLost)
      mesh.dispose()
    }
  }, [object])

  return <dialog ref={dialog} tabIndex={-1} className="room-inspect" data-object={object.id} data-closing={closing} aria-labelledby="room-inspect-title" aria-describedby="room-inspect-story room-inspect-dismiss"
    onAnimationEnd={event => { if (event.target === event.currentTarget && event.animationName === 'room-inspect-dismiss') onClose() }}
    onPointerDown={() => { dismissStarted.current = true }}
    onPointerCancel={() => { dismissStarted.current = false }}
    onClick={event => {
      event.stopPropagation()
      // Touch can deliver the opening tap's synthetic click to the new top layer.
      if (dismissStarted.current || event.detail === 0) dismiss()
      dismissStarted.current = false
    }}
    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); dismiss() } }}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); dismiss() }}>
    <p id="room-inspect-dismiss" className="sr-only">{t('room_object_dismiss')}</p>
    <div className="room-inspect__content">
      <div className="room-inspect__model">
        <canvas ref={canvas} aria-hidden="true" hidden={unavailable} />
        {unavailable && <p className="room-inspect__unavailable" role="status">{t('room_object_unavailable')}</p>}
      </div>
      <div className="room-inspect__text">
        <p className="room-inspect__subtitle">{t(object.subtitle)}</p>
        <h2 id="room-inspect-title">{t(object.title)}</h2>
        <div id="room-inspect-story" className="room-inspect__story">
          {object.paragraphs.map(key => <p key={key}>{t(key)}</p>)}
        </div>
      </div>
    </div>
  </dialog>
}
