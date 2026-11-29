import { memo, useLayoutEffect, useRef } from 'react'
import { animateAtlas, animateFurnaceEntry, animatePassageEntry, animateWorld, drawAtlas, WORLD_ART, WORLD_HEIGHT, WORLD_WIDTH, type WorldFlags, type WorldId } from '../lib/worldArt'
import { getTimePhase } from '../lib/fishingTime'

type Props = WorldFlags & { scene: WorldId | 'atlas'; paused?: boolean; passageEntry?: boolean; furnaceEntry?: boolean; netherEntry?: boolean }

// Cache all terrain once. Only small pixel effects are repainted at 24 fps.
// No React updates occur inside the animation loop.
export const WorldCanvas = memo(function WorldCanvas({ scene, paused = false, passageEntry = false, furnaceEntry = false, netherEntry = false, hasWardenRod, soulFlame, dragonReturns }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const elapsed = useRef(0)
  const entryStarted = useRef<number | null>(null)
  const furnaceStarted = useRef<number | null>(null)
  const netherStarted = useRef<number | null>(null)

  useLayoutEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !ctx) return
    const background = document.createElement('canvas')
    const base = background.getContext('2d', { alpha: false })
    if (!base) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!passageEntry) entryStarted.current = null
    else if (entryStarted.current === null) entryStarted.current = performance.now()
    if (!furnaceEntry) furnaceStarted.current = null
    else if (furnaceStarted.current === null) furnaceStarted.current = performance.now()
    if (!netherEntry) netherStarted.current = null
    else if (netherStarted.current === null) netherStarted.current = performance.now()
    const flags = { hasWardenRod, soulFlame, dragonReturns, timePhase: getTimePhase() }
    let portrait = false
    let frame = 0
    let last = 0
    let disposed = false

    const paint = () => {
      ctx.drawImage(background, 0, 0)
      if (scene === 'atlas') animateAtlas(ctx, elapsed.current, portrait)
      else if (scene === 'furnace' && furnaceStarted.current !== null) animateFurnaceEntry(ctx, (performance.now() - furnaceStarted.current) / 1000)
      else animateWorld(ctx, scene, elapsed.current, flags, scene === 'nether' && netherStarted.current !== null ? (performance.now() - netherStarted.current) / 1000 : null)
      if (scene === 'silent-steps' && entryStarted.current !== null) {
        animatePassageEntry(ctx, (performance.now() - entryStarted.current) / 1000)
      }
    }
    const rebuild = () => {
      portrait = scene === 'atlas' && canvas.clientWidth / canvas.clientHeight < 1.2
      canvas.width = background.width = portrait ? 480 : WORLD_WIDTH
      canvas.height = background.height = portrait ? 660 : WORLD_HEIGHT
      ctx.imageSmoothingEnabled = base.imageSmoothingEnabled = false
      if (scene === 'atlas') drawAtlas(base, portrait)
      else WORLD_ART[scene](base, flags)
      if (scene === 'fishing') canvas.dataset.timePhase = flags.timePhase
      paint()
    }
    const refreshTime = () => {
      if (scene !== 'fishing') return
      const phase = getTimePhase()
      if (phase === flags.timePhase) return
      flags.timePhase = phase
      rebuild()
    }
    const tick = (now: number) => {
      if (disposed) return
      if (!last) last = now
      if (now - last >= 1000 / 24) {
        elapsed.current += Math.min(now - last, 100) / 1000
        last = now
        paint()
      }
      frame = requestAnimationFrame(tick)
    }
    const resume = () => {
      cancelAnimationFrame(frame)
      last = 0
      refreshTime()
      if (!paused && !document.hidden && !motion.matches) frame = requestAnimationFrame(tick)
      else paint()
    }
    rebuild()
    resume()
    const clock = scene === 'fishing' ? window.setInterval(() => {
      if (!document.hidden) refreshTime()
    }, 30_000) : undefined
    // Only the atlas changes its drawing layout; world art uses CSS cropping.
    const resize = scene === 'atlas' ? new ResizeObserver(() => {
      const next = canvas.clientWidth / canvas.clientHeight < 1.2
      if (next !== portrait) rebuild()
    }) : null
    resize?.observe(canvas)
    document.addEventListener('visibilitychange', resume)
    motion.addEventListener('change', resume)
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      window.clearInterval(clock)
      resize?.disconnect()
      document.removeEventListener('visibilitychange', resume)
      motion.removeEventListener('change', resume)
    }
  }, [scene, paused, passageEntry, furnaceEntry, netherEntry, hasWardenRod, soulFlame, dragonReturns])

  return <canvas ref={ref} className={scene === 'atlas' ? 'game-map__art' : 'game-world__art'} width={WORLD_WIDTH} height={WORLD_HEIGHT} aria-hidden="true" />
})
