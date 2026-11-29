import { useCallback, useEffect, useRef, useState } from 'react'
import { advanceJourney, BEAT_MS, createJourney, moveJourney, type Journey } from '../lib/deepDark'

export function useSilentSteps(enabled: boolean) {
  const [journey, setJourney] = useState(createJourney)
  const current = useRef(journey)
  const commit = useCallback((next: Journey) => {
    current.current = next
    setJourney(next)
    return next
  }, [])
  const step = useCallback((to: number) => enabled ? commit(moveJourney(current.current, to)) : current.current, [commit, enabled])
  const restart = useCallback(() => commit(createJourney()), [commit])

  useEffect(() => {
    if (!enabled || !journey.started || journey.outcome !== 'playing') return
    let last = performance.now()
    let remaining = 0
    const tick = () => {
      const now = performance.now()
      if (!document.hidden) {
        remaining += now - last
        let next = current.current
        while (remaining >= BEAT_MS && next.outcome === 'playing') {
          next = advanceJourney(next)
          remaining -= BEAT_MS
        }
        if (next !== current.current) commit(next)
      }
      last = now
    }
    const visibility = () => { last = performance.now() }
    const timer = window.setInterval(tick, 50)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [enabled, journey.started, journey.outcome, commit])
  return { journey, step, restart }
}
