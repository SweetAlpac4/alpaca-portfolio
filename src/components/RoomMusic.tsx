import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Cross2Icon, PlayIcon, PauseIcon, SpeakerLoudIcon } from '@radix-ui/react-icons'
import { ROOM_MUSIC } from '../data/roomMusic'
import { useMusic } from './MusicPlayer'
import './RoomMusic.css'

const preference = 'portfolio-room-song'
function initialSong() {
  try { return Math.max(0, ROOM_MUSIC.findIndex(song => song.id === localStorage.getItem(preference))) }
  catch { return 0 }
}
function time(value: number) {
  return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`
}

export function RoomMusic({ open, onClose, gameActive }: { open: boolean; onClose: () => void; gameActive: boolean }) {
  const { suspend, resume, muted, volume, setVolume } = useMusic()
  const [selected, setSelected] = useState(initialSong)
  const [active, setActive] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const audio = useRef<HTMLAudioElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const request = useRef(0)
  const song = ROOM_MUSIC[selected]

  useLayoutEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.current?.showModal()
    return () => { dialog.current?.close(); opener?.focus({ preventScroll: true }) }
  }, [open])
  useEffect(() => {
    if (!playing) return
    suspend()
    return resume
  }, [playing, suspend, resume])
  useEffect(() => {
    if (audio.current) audio.current.volume = muted ? 0 : volume
  }, [muted, volume])
  useEffect(() => {
    if (gameActive) { request.current++; audio.current?.pause() }
  }, [gameActive])
  useEffect(() => {
    const el = audio.current
    return () => { request.current++; el?.pause(); el?.removeAttribute('src'); el?.load() }
  }, [])

  function play(index: number) {
    const el = audio.current
    if (!el) return
    const token = ++request.current
    setError(false)
    if (active !== index) {
      el.src = `/audio/${encodeURIComponent(ROOM_MUSIC[index].file)}`
      setActive(index); setPosition(0); setDuration(0)
    }
    el.volume = muted ? 0 : volume
    void el.play().catch(() => { if (request.current === token) { setError(true); setPlaying(false) } })
  }
  function pause() { request.current++; audio.current?.pause() }
  function useAsBackground() {
    try { localStorage.setItem(preference, song.id) } catch { /* Storage is optional. */ }
    play(selected)
  }

  return <>
    <audio ref={audio} loop preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onTimeUpdate={event => setPosition(event.currentTarget.currentTime)}
      onDurationChange={event => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
      onError={() => { setError(true); setPlaying(false) }} />
    {!open && active !== null && !gameActive && <div className="room-music-mini">
      <button type="button" onClick={playing ? pause : () => play(active)} aria-label={playing ? 'Pause room music' : 'Play room music'}>{playing ? <PauseIcon /> : <PlayIcon />}</button>
      <span>{ROOM_MUSIC[active].title}</span>
    </div>}
    {open && <dialog ref={dialog} className="room-music" aria-labelledby="room-music-title"
      onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose() }}>
      <header className="room-music__header">
        <div><h2 id="room-music-title">Jukebox</h2><p>Music discs · My collection</p></div>
        <button type="button" className="room-music__close" onClick={onClose} aria-label="Close music"><Cross2Icon /></button>
      </header>
      <div className="room-music__body">
        <nav aria-label="Favorite songs" className="room-music__list">
          <p>Choose a music disc</p>
          {ROOM_MUSIC.map((track, index) => <button key={track.id} type="button" aria-current={selected === index ? 'true' : undefined} onClick={() => setSelected(index)}>
            <span className="room-music__disc" data-disc={index} aria-hidden="true"><span /></span>
            <span><strong>{track.title}</strong><small>{track.artist}{index < 3 && <em>TOP {index + 1}</em>}</small></span>
            {active === index && playing && <SpeakerLoudIcon aria-label="Playing" />}
          </button>)}
        </nav>
        <article className="room-music__story" aria-labelledby="room-song-title">
          <p className="room-music__artist">Music Disc / {song.artist}</p>
          <h3 id="room-song-title">{song.title}</h3>
          <p className="room-music__why">Why this one stays</p>
          <div className="room-music__notes" key={song.id} tabIndex={0} aria-label="Why I love this song">{song.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
          <div className="room-music__actions">
            <button type="button" onClick={active === selected && playing ? pause : () => play(selected)}>
              {active === selected && playing ? <PauseIcon /> : <PlayIcon />}{active === selected && playing ? 'Pause' : 'Play this song'}
            </button>
            <button type="button" onClick={useAsBackground}>Set as room music</button>
          </div>
          <small>Keep listening with this panel closed. Your room selection is saved for your next visit.</small>
        </article>
      </div>
      <footer className="room-music__player">
        <button className="room-music__transport" type="button" aria-label={playing ? 'Pause playback' : 'Resume playback'} onClick={playing ? pause : () => play(active ?? selected)}>{playing ? <PauseIcon /> : <PlayIcon />}</button>
        <div className="room-music__now"><strong>{active === null ? 'Nothing playing yet' : ROOM_MUSIC[active].title}</strong><span aria-live="polite">{error ? 'Could not play this song. Please try again.' : playing ? (muted ? 'Playing · muted' : 'Playing in your room') : 'Paused'}</span></div>
        <label className="room-music__volume"><SpeakerLoudIcon /><input type="range" aria-label="Room music volume" min="0" max="1" step="0.01" value={muted ? 0 : volume} onChange={event => setVolume(Number(event.target.value))} /></label>
        <label className="room-music__seek"><span>{time(position)}</span><input type="range" aria-label="Song position" min="0" max={duration || 0} step="1" value={position} disabled={!duration} onChange={event => { if (audio.current) audio.current.currentTime = Number(event.target.value); setPosition(Number(event.target.value)) }} /><span>{time(duration)}</span></label>
      </footer>
    </dialog>}
  </>
}
