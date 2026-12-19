import { requestFrame } from './animationFrames'
// Audio that lives beside the two looping music tracks.
export const AUDIO_FILES = {
  sculk: '/audio/sculk_clicking1.ogg',
  emerge: '/audio/emerge.ogg',
  cave: '/audio/cave14.ogg',
} as const

const ramps = new WeakMap<HTMLAudioElement, number>()

// Shared volume ramp so music, entry sounds and ambience fade consistently.
export function fadeAudio(
  el: HTMLAudioElement,
  target: number,
  duration = 600,
  done?: () => void,
) {
  const token = (ramps.get(el) ?? 0) + 1
  ramps.set(el, token)
  const from = el.volume
  const clamp = (value: number) => Math.max(0, Math.min(1, value))
  if (duration <= 0) {
    el.volume = clamp(target)
    done?.()
    return
  }
  const start = performance.now()
  const tick = (now: number) => {
    if (ramps.get(el) !== token) return
    const k = Math.min(1, (now - start) / duration)
    el.volume = clamp(from + (target - from) * k)
    if (k < 1) requestFrame(tick)
    else done?.()
  }
  requestFrame(tick)
}
