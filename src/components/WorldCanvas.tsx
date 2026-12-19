import { requestFrame, cancelFrame } from '../lib/animationFrames'
import { memo, useLayoutEffect, useRef } from 'react'
import { animateAtlas, animateFlightEntry, animateFurnaceEntry, animatePassageEntry, animateWorld, drawAtlas, WORLD_ART, WORLD_HEIGHT, WORLD_WIDTH, type WorldFlags, type WorldId } from '../lib/worldArt'
import { getTimePhase } from '../lib/fishingTime'

type Props = WorldFlags & { scene: WorldId | 'atlas'; paused?: boolean; thumbnail?: boolean; fishingEntry?: boolean; passageEntry?: boolean; furnaceEntry?: boolean; netherEntry?: boolean; flightEntry?: boolean }

const FRAME_INTERVAL = 1000 / 24

// Cache all terrain once. Only small pixel effects are repainted at 24 fps.
// No React updates occur inside the animation loop.
export const WorldCanvas = memo(function WorldCanvas({ scene, paused = false, thumbnail = false, fishingEntry = false, passageEntry = false, furnaceEntry = false, netherEntry = false, flightEntry = false, hasWardenRod, soulFlame, dragonReturns }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const terrain = useRef<{ canvas: HTMLCanvasElement; key: string } | null>(null)
  const elapsed = useRef(0)
  const entryStarted = useRef<number | null>(null)
  const furnaceStarted = useRef<number | null>(null)
  const flightStarted = useRef<number | null>(null)
  const worldEntryStarted = useRef<number | null>(null)

  useLayoutEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !ctx) return
    const background = terrain.current?.canvas ?? document.createElement('canvas')
    const base = background.getContext('2d', { alpha: false })
    if (!base) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!passageEntry) entryStarted.current = null
    else if (entryStarted.current === null) entryStarted.current = performance.now()
    if (!furnaceEntry) furnaceStarted.current = null
    else if (furnaceStarted.current === null) furnaceStarted.current = performance.now()
    if (!fishingEntry && !netherEntry) worldEntryStarted.current = null
    else if (worldEntryStarted.current === null) worldEntryStarted.current = performance.now()
    if (!flightEntry) flightStarted.current = null
    else if (flightStarted.current === null) flightStarted.current = performance.now()
    const flags = { hasWardenRod, soulFlame, dragonReturns, timePhase: getTimePhase() }
    let portrait = false
    let cameraX = 0
    let cameraY = 0
    let frame = 0
    let last = 0
    let nextPaint = 0
    let disposed = false

    const paint = (now = performance.now()) => {
      ctx.drawImage(background, 0, 0)
      ctx.save()
      ctx.translate(cameraX, cameraY)
      if (scene === 'atlas') animateAtlas(ctx, elapsed.current, portrait)
      else if (scene === 'furnace' && furnaceStarted.current !== null) animateFurnaceEntry(ctx, (now - furnaceStarted.current) / 1000)
      else animateWorld(ctx, scene, elapsed.current, flags, worldEntryStarted.current === null ? null : (now - worldEntryStarted.current) / 1000)
      if (scene === 'flight' && flightStarted.current !== null) {
        animateFlightEntry(ctx, (now - flightStarted.current) / 1000, -cameraY)
      }
      if (scene === 'silent-steps' && entryStarted.current !== null) {
        animatePassageEntry(ctx, (now - entryStarted.current) / 1000)
      }
      ctx.restore()
      // The painted thumbnail is its own retained bitmap. Only live worlds need
      // the second backing store to composite additional animation frames.
      if (thumbnail) {
        background.width = 0
        background.height = 0
        terrain.current = null
      }
    }
    const rebuild = () => {
      portrait = (scene === 'atlas' || scene === 'flight') && canvas.clientWidth / canvas.clientHeight < 1.2
      const flightPortrait = scene === 'flight' && portrait
      const width = flightPortrait ? 360 : portrait ? 480 : WORLD_WIDTH
      const height = flightPortrait ? Math.round(360 * canvas.clientHeight / canvas.clientWidth) : portrait ? 660 : WORLD_HEIGHT
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      cameraX = flightPortrait ? -310 : 0
      cameraY = flightPortrait ? Math.round((height - WORLD_HEIGHT) / 2) : 0
      ctx.imageSmoothingEnabled = false
      const key = JSON.stringify([scene, width, height, hasWardenRod, soulFlame, dragonReturns, scene === 'fishing' ? flags.timePhase : null])
      if (terrain.current?.key === key) return
      background.width = width
      background.height = height
      ctx.imageSmoothingEnabled = base.imageSmoothingEnabled = false
      if (flightPortrait) {
        // Frame the entire island rather than cropping two pillars and the flight path.
        base.fillStyle = '#151f37'
        base.fillRect(0, 0, canvas.width, canvas.height)
        // Extend the sky past the landscape's original 640×360 bounds.
        const sky = ['#151f37', '#222a46', '#34364f', '#51455d', '#736078', '#9a7e91']
        sky.forEach((color, i) => {
          base.fillStyle = color
          base.fillRect(0, cameraY + i * 60, canvas.width, 60)
        })
        base.fillStyle = '#81829d'
        for (let i = 0; i < 35; i++) {
          base.fillRect((i * 137 + i * i) % 360, (i * 53 + 11) % Math.max(1, cameraY), 1, 1)
        }
        base.fillStyle = '#9a7e91'
        base.fillRect(0, cameraY + WORLD_HEIGHT, canvas.width, canvas.height)
      }
      base.save()
      base.translate(cameraX, cameraY)
      if (scene === 'atlas') drawAtlas(base, portrait)
      else WORLD_ART[scene](base, flags)
      base.restore()
      terrain.current = { canvas: background, key }
      if (scene === 'fishing') canvas.dataset.timePhase = flags.timePhase
    }
    const refreshTime = () => {
      if (scene !== 'fishing') return
      const phase = getTimePhase()
      if (phase === flags.timePhase) return
      flags.timePhase = phase
      rebuild()
      paint()
    }
    const tick = (now: number) => {
      if (disposed) return
      if (now >= nextPaint) {
        elapsed.current += Math.min(now - last, 100) / 1000
        last = now
        nextPaint += FRAME_INTERVAL * (Math.floor((now - nextPaint) / FRAME_INTERVAL) + 1)
        paint(now)
      }
      frame = requestFrame(tick)
    }
    const resume = () => {
      cancelFrame(frame)
      last = performance.now()
      nextPaint = last + FRAME_INTERVAL
      refreshTime()
      if (!paused && !thumbnail && !document.hidden && !motion.matches && (scene !== 'furnace' || furnaceEntry)) {
        frame = requestFrame(tick)
      }
    }
    rebuild()
    paint()
    resume()
    const clock = scene === 'fishing' ? window.setInterval(() => {
      if (!document.hidden) refreshTime()
    }, 30_000) : undefined
    // The End needs its entire island in frame during the summoning on phones.
    const resize = scene === 'atlas' || scene === 'flight' ? new ResizeObserver(() => {
      const next = canvas.clientWidth / canvas.clientHeight < 1.2
      if (next !== portrait || (scene === 'flight' && next && canvas.height !== Math.round(360 * canvas.clientHeight / canvas.clientWidth))) {
        rebuild()
        paint()
      }
    }) : null
    resize?.observe(canvas)
    document.addEventListener('visibilitychange', resume)
    motion.addEventListener('change', resume)
    return () => {
      disposed = true
      cancelFrame(frame)
      window.clearInterval(clock)
      resize?.disconnect()
      document.removeEventListener('visibilitychange', resume)
      motion.removeEventListener('change', resume)
    }
  }, [scene, paused, thumbnail, fishingEntry, passageEntry, furnaceEntry, netherEntry, flightEntry, hasWardenRod, soulFlame, dragonReturns])

  return <canvas ref={ref} className={scene === 'atlas' ? 'game-map__art' : 'game-world__art'} width={WORLD_WIDTH} height={WORLD_HEIGHT} aria-hidden="true" />
})
