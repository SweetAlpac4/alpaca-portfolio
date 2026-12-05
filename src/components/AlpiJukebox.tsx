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
        <svg viewBox="0 0 30 30" shapeRendering="crispEdges" aria-hidden="true">
          {/* Cream wool, a little mint hoodie, and a sunny flower. */}
          <path fill="#182f3b" d="M7 1h4v5h8V1h4v2h2v7h2v2h1v8h-2v2h-2v2h2v5H4v-5h2v-2H4v-2H2v-8h1v-2h2V3h2z" />
          <path fill="#f4d8c5" d="M7 2h3v1h1v7H6V4h1zm13 0h3v2h1v6h-5V3h1z" />
          <path fill="#e99eac" d="M8 4h2v5H8zm12 0h2v5h-2z" />
          <path fill="#dfbd9f" d="M7 8h5V7h7v1h4v2h3v3h1v6h-2v2h-3v2H8v-2H5v-2H3v-6h1v-3h3z" />
          <path fill="#fff0d6" d="M8 8h4V7h7v1h3v2h3v3h1v4h-2v2h-3v2H9v-2H6v-2H4v-4h1v-3h3z" />
          <path fill="#fff9ec" d="M7 10h3V9h4v1h2V9h4v1h3v2h-2v1h-3v-1h-3v1h-3v-1H9v1H6v-2h1z" />
          <path fill="#352938" d="M8 13h4v1h1v3h-1v1H9v-1H8zm10 0h4v4h-1v1h-3v-1h-1v-3h1z" />
          <path fill="#895571" d="M10 16h2v1h-2zm9 0h2v1h-2z" />
          <path fill="#fff9ef" d="M9 14h2v2H9zm9 0h2v2h-2z" />
          <path fill="#eea3ac" d="M6 17h3v2H6zm15 0h3v2h-3z" />
          <path className="alpi-neutral-mouth" fill="#70464c" d="M14 17h2v1h-1v1h-1z" />
          <path fill="#318d80" d="M9 22h12v1h3v2h1v3H5v-3h1v-2h3z" />
          <path fill="#7de1bd" d="M9 22h3v1h6v-1h3v2h2v2h-2v1H9v-1H7v-2h2z" />
          <path fill="#e3fff0" d="M11 24h1v3h-1zm7 0h1v3h-1z" />
          <path fill="#49ab83" d="M22 7h4V5h3v3h-2v2h-5z" />
          <path fill="#e88266" d="M23 4h3v1h2v3h-1v2h-4V9h-2V6h2z" />
          <path fill="#ffad76" d="M23 5h3v2h1v1h-2v1h-2V8h-1V6h1z" />
          <path fill="#fff19f" d="M24 6h2v2h-2z" />
          <g className="alpi-pose alpi-pose--typing">
            <path fill="#263950" stroke="#a6def5" strokeWidth=".8" d="M5 23h20v1h2v5H3v-5h2z" />
            <path fill="#deefff" d="M5 25h2v1H5zm4 0h2v1H9zm4 0h2v1h-2zm4 0h2v1h-2zm4 0h2v1h-2zm-10 2h8v1h-8z" />
            <path className="alpi-key-paws" fill="#fff0d6" d="M7 23h4v2H7zm12 0h4v2h-4z" />
            <path className="alpi-typing-spark" fill="#ffe294" d="M2 20h1v3H2zm-1 1h3v1H1zm26-1h1v3h-1zm-1 1h3v1h-3z" />
          </g>
          <g className="alpi-pose alpi-pose--singing">
            <path fill="#fff0d6" d="M7 12h7v6H7zm9 0h7v6h-7z" />
            <path fill="#58353f" d="M8 15h1v-1h3v1h1v1h-2v-1h-1v1H8zm9 0h1v-1h3v1h1v1h-2v-1h-1v1h-2zM14 16h2v1h1v2h-1v1h-2v-1h-1v-2h1z" />
            <path fill="#fa9eac" d="M14 18h2v1h-2z" />
            <path className="alpi-song-note" fill="#ffe89a" stroke="#183044" strokeWidth=".5" d="M28 7h5v2h-3v6h-1v1h-4v-3h3z" />
            <path className="alpi-song-note alpi-song-note--echo" fill="#9bead7" stroke="#183044" strokeWidth=".5" d="M2 5h3v2H4v4H0V9h2z" />
          </g>
          <g className="alpi-pose alpi-pose--pouting">
            <path className="alpi-pout-cheeks" fill="#f69baf" d="M5 16h5v1h1v2h-1v1H7v-1H5zm20 0h-5v1h-1v2h1v1h3v-1h2z" />
            <path fill="#86505b" d="M14 16h2v1h-2zm-1 1h1v1h-1zm3 0h1v1h-1zm-2 1h2v1h-2z" />
          </g>
        </svg>
      </a>
    </aside>
  )
}
