// Audio that lives beside the two looping music tracks.
export const AUDIO_FILES = {
  sculk: '/audio/sculk_clicking1.ogg',
  emerge: '/audio/emerge.ogg',
  cave: '/audio/cave14.ogg',
} as const

// Shared volume ramp so music, entry sounds and ambience fade consistently.
export function fadeAudio(
  el: HTMLAudioElement,
  target: number,
  duration = 600,
  done?: () => void,
) {
  const from = el.volume
  const clamp = (value: number) => Math.max(0, Math.min(1, value))
  if (duration <= 0) {
    el.volume = clamp(target)
    done?.()
    return
  }
  const start = performance.now()
  const tick = (now: number) => {
    const k = Math.min(1, (now - start) / duration)
    el.volume = clamp(from + (target - from) * k)
    if (k < 1) requestAnimationFrame(tick)
    else done?.()
  }
  requestAnimationFrame(tick)
}
