import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import './AlpiJukebox.css'

type Track = {
  title: string
  artist: string
  url: string | null
  playing: boolean
}

const demoTrack: Track = {
  title: 'Usseewa',
  artist: 'Ado',
  url: 'https://open.spotify.com/artist/6mEQK9m2krja6X1cfsAjfl',
  playing: true,
}

function isTrack(value: unknown): value is Track {
  if (!value || typeof value !== 'object') return false
  const track = value as Track
  return typeof track.title === 'string' && typeof track.artist === 'string' &&
    typeof track.playing === 'boolean' &&
    (track.url === null || (typeof track.url === 'string' && track.url.startsWith('https://open.spotify.com/')))
}

export function AlpiJukebox() {
  const { lang } = useLang()
  const id = lang === 'id'
  const demo = new URLSearchParams(window.location.search).get('jukebox') === 'demo'
  const [track, setTrack] = useState<Track | null>(demo ? demoTrack : null)

  useEffect(() => {
    if (demo) return
    let request: AbortController | null = null
    let timer: number | undefined
    let stopped = false

    async function refresh() {
      window.clearTimeout(timer)
      if (stopped || document.hidden) return
      request?.abort()
      const controller = new AbortController()
      request = controller
      try {
        const res = await fetch('/api/jukebox', { signal: controller.signal })
        if (res.status === 404 || res.status === 204) {
          if (!controller.signal.aborted) setTrack(null)
          stopped = res.status === 404
          return
        }
        if (!res.ok) throw new Error('Jukebox unavailable')
        const data: unknown = await res.json()
        if (!controller.signal.aborted) setTrack(isTrack(data) ? data : null)
      } catch {
        // Avoid displaying stale playback, including after a private session starts.
        if (!controller.signal.aborted) setTrack(null)
      } finally {
        if (!stopped && !controller.signal.aborted) timer = window.setTimeout(refresh, 30_000)
      }
    }

    function onVisibility() {
      if (document.hidden) {
        window.clearTimeout(timer)
        request?.abort()
      } else {
        void refresh()
      }
    }
    void refresh()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stopped = true
      request?.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [demo])

  if (!track) return null

  const status = demo ? (id ? 'Spotify Nabil · Demo' : 'Nabil’s Spotify · Demo')
    : track.playing ? (id ? 'Nabil lagi dengerin' : 'Nabil is listening')
      : (id ? 'Spotify Nabil · Dijeda' : 'Nabil’s Spotify · Paused')
  const shortStatus = demo ? 'Nabil · Demo' : track.playing ? (id ? 'Nabil dengerin' : 'Nabil listening')
    : (id ? 'Nabil · Dijeda' : 'Nabil · Paused')
  const open = id ? 'Alpi: buka di Spotify (tab baru)' : 'Alpi: open in Spotify (new tab)'

  return (
    <aside className="alpi-jukebox" aria-label={status}>
      <svg className="alpi-jukebox__spotify" viewBox="0 0 24 24" role="img" aria-label="Spotify">
        <path fill="currentColor" d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm5.5 17.3a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.1-10.56-1.15a.75.75 0 1 1-.33-1.46c4.58-1.04 8.5-.6 11.67 1.33.35.22.46.67.25 1.03Zm1.47-3.27a.93.93 0 0 1-1.28.3c-3.22-1.98-8.13-2.55-11.94-1.4a.93.93 0 1 1-.54-1.78c4.35-1.32 9.76-.68 13.45 1.59.44.27.58.84.31 1.29Zm.13-3.4C15.23 8.33 8.84 8.11 5.14 9.23a1.12 1.12 0 0 1-.65-2.15c4.24-1.29 11.3-1.04 15.75 1.6a1.12 1.12 0 1 1-1.14 1.95Z" />
      </svg>
      <div className="alpi-jukebox__info">
        <p className="alpi-jukebox__meta" aria-hidden="true">
          <span className="alpi-jukebox__status">{status}</span>
          <span className="alpi-jukebox__status-compact">{shortStatus}</span>
        </p>
        <p className="alpi-jukebox__song" title={`${track.title} · ${track.artist}`}>
          {track.title}<span className="alpi-jukebox__artist"> · {track.artist}</span>
        </p>
      </div>
      <a className="alpi-jukebox__open" href={track.url ?? 'https://open.spotify.com/'} target="_blank" rel="noreferrer" aria-label={open} title={open}>
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true">
          <path fill="#132825" d="M4 2h5v3h6V2h5v11h-2v2h2v2h2v6H2v-6h2v-2h2v-2H4z" />
          <path fill="#9b8068" d="M5 3h3v5H5zm11 0h3v5h-3z" />
          <path fill="#f6ecda" d="M6 4h2v3h8V4h2v9h-2v3H8v-3H6z" />
          <path fill="#dac6a7" d="M8 11h8v4H8zm-2-7h1v2H6zm11 0h1v2h-1z" />
          <path fill="#162521" d="M8 9h2v2H8zm6 0h2v2h-2z" />
          <path className="alpi-neutral-mouth" fill="#162521" d="M11 12h2v1h-2z" />
          <path fill="#66d0b3" d="M6 16h3v2h6v-2h3v2h2v4H4v-4h2z" />
          <path fill="#2e8577" d="M4 20h16v2H4zm5-2h2v1H9zm4 0h2v1h-2z" />
          <path fill="#e3fff2" d="M10 19h1v2h-1zm3 0h1v2h-1z" />
          <g className="alpi-pose alpi-pose--typing">
            <path fill="#182839" stroke="#9ed8f4" strokeWidth=".8" d="M3 17h18v1h1v5H2v-5h1z" />
            <path fill="#dcf3ff" d="M4 19h2v1H4zm4 0h2v1H8zm4 0h2v1h-2zm4 0h2v1h-2zm3 0h1v1h-1zm-11 2h8v1H8z" />
            <path className="alpi-typing-spark" fill="#ffe294" d="M2 13h1v2H2zm-1 1h3v1H1zm20-1h1v2h-1zm-1 1h3v1h-3z" />
            <path className="alpi-key-paws" fill="#f6ecda" d="M6 18h3v2H6zm9 0h3v2h-3z" />
          </g>
          <g className="alpi-pose alpi-pose--singing">
            <path fill="#52332c" d="M11 11h2v1h1v2h-4v-2h1z" />
            <path fill="#ffb39e" d="M11 13h2v1h-2z" />
            <path className="alpi-song-note" fill="#ffe294" stroke="#183044" strokeWidth=".5" d="M21 4h5v2h-3v6h-1v1h-4v-3h3z" />
            <path className="alpi-song-note alpi-song-note--echo" fill="#9bead7" stroke="#183044" strokeWidth=".5" d="M2 7h3v2H4v4H0v-2h2z" />
          </g>
          <g className="alpi-pose alpi-pose--pouting">
            <path className="alpi-pout-cheeks" fill="#f3a2ad" d="M6 11h4v2H6zm8 0h4v2h-4z" />
            <path fill="#58353f" d="M10 12h4v1h-1v1h-2v-1h-1zM7 8h2v1H7zm8 0h2v1h-2z" />
          </g>
        </svg>
        <span className="alpi-motion-caption alpi-pose alpi-pose--typing" aria-hidden="true">{id ? 'Ngetik…' : 'Typing…'}</span>
        <span className="alpi-motion-caption alpi-pose alpi-pose--singing" aria-hidden="true">{id ? 'Nyanyi ♪' : 'Singing ♪'}</span>
        <span className="alpi-motion-caption alpi-pose alpi-pose--pouting" aria-hidden="true">{id ? 'Manyun' : 'Pouting'}</span>
      </a>
    </aside>
  )
}
