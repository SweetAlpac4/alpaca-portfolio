import { useCallback, useEffect, useRef } from 'react'
import { AUDIO_FILES } from '../lib/audio'
import { sensor, type Journey } from '../lib/deepDark'

export function useSculkCues(journey: Journey, enabled: boolean, muted: boolean, volume: number) {
  const audio = useRef<{ sculk: HTMLAudioElement; warden: HTMLAudioElement } | null>(null)
  const context = useRef<AudioContext | null>(null)
  const unlock = useCallback(() => {
    if (!enabled || muted) return
    try {
      context.current ??= new AudioContext()
      void context.current.resume().catch(() => {})
    } catch { /* Visual feedback remains available without audio. */ }
  }, [enabled, muted])

  useEffect(() => {
    if (!enabled) return
    const sounds = { sculk: new Audio(AUDIO_FILES.sculk), warden: new Audio(AUDIO_FILES.emerge) }
    audio.current = sounds
    return () => {
      for (const el of Object.values(sounds)) {
        el.pause()
        el.removeAttribute('src')
        el.load()
      }
      audio.current = null
      void context.current?.close().catch(() => {})
      context.current = null
    }
  }, [enabled])

  useEffect(() => {
    const sounds = audio.current
    if (!sounds || muted || !journey.started || document.hidden || journey.outcome === 'won') return
    const phase = sensor(journey.pos, journey.beat)
    const failed = journey.outcome === 'caught'
    if (!failed && (journey.outcome !== 'playing' || phase === 'safe' || phase === 'quiet')) return
    const el = failed ? sounds.warden : sounds.sculk
    el.currentTime = 0
    el.playbackRate = failed ? 1 : phase === 'warning' ? 1.3 : .85
    el.volume = Math.min(1, volume * (failed ? .7 : phase === 'warning' ? .24 : .45))
    void el.play().catch(() => {})
    const oscillators: OscillatorNode[] = []
    const ctx = context.current
    if (failed && ctx?.state === 'running') {
      for (const offset of [0, .2, .8, 1]) {
        const oscillator = ctx.createOscillator(), gain = ctx.createGain()
        const start = ctx.currentTime + offset
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(68, start)
        oscillator.frequency.exponentialRampToValueAtTime(40, start + .16)
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(volume * .45, start + .025)
        gain.gain.exponentialRampToValueAtTime(.001, start + .18)
        oscillator.connect(gain).connect(ctx.destination)
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
        oscillator.start(start)
        oscillator.stop(start + .2)
        oscillators.push(oscillator)
      }
    }
    const stop = () => {
      el.pause()
      for (const oscillator of oscillators) { try { oscillator.stop() } catch { /* already ended */ } }
    }
    const hidden = () => { if (document.hidden) stop() }
    const timer = window.setTimeout(stop, failed ? 1800 : phase === 'warning' ? 130 : 260)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', hidden)
      stop()
    }
  }, [enabled, journey.started, journey.pos, journey.beat, journey.outcome, muted, volume])
  return unlock
}
