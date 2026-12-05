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
  const open = id ? 'Mayreel: buka di Spotify (tab baru)' : 'Mayreel: open in Spotify (new tab)'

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
          <g className="mayreel-head">
            <svg x="1" y="0" width="28" height="25" viewBox="4.5 0 24 16.8" overflow="hidden">
              <image className="mayreel-sprite" href="/img/mayreel-jukebox.png" x="0" y="0" width="30" height="30" preserveAspectRatio="xMidYMin meet" />
            </svg>
          </g>
          <g className="alpi-pose alpi-pose--desk">
            <g className="mayreel-keyboard">
              <rect x="8.5" y="24" width="13" height="5" rx="1" fill="#263950" stroke="#a6def5" strokeWidth=".8" />
              <path fill="#deefff" d="M10 25h2v1h-2zm3 0h1v1h-1zm2 0h1v1h-1zm2 0h1v1h-1zm2 0h1v1h-1zm-7 2h6v1h-6z" />
            </g>
          </g>
          <g className="alpi-pose alpi-pose--typing">
            <path className="alpi-key-paws" fill="#ffe3c8" d="M10 23h3v2h-3zm7 0h3v2h-3z" />
          </g>
          <g className="alpi-pose alpi-pose--angry">
            <path d="M24 5l1-2m1 4 2-1m-4 2-1 2m1-3-2-1" fill="none" stroke="#ff637d" strokeWidth="1.6" strokeLinecap="square" />
            <path d="m10 15 3.5 1.8m5-1.8-3 1.8" fill="none" stroke="#542c3b" strokeWidth="1.35" />
            <g className="mayreel-fists" fill="#ffe3c8" stroke="#90536b" strokeWidth=".8">
              <rect x="9" y="21" width="4" height="3.5" rx="1" />
              <rect x="17" y="21" width="4" height="3.5" rx="1" />
            </g>
            <path className="mayreel-impact" fill="#ffe294" d="M6 24h2v1H6zm0 3h2v1H6zm16-3h2v1h-2zm0 3h2v1h-2z" />
          </g>
          <g className="alpi-pose alpi-pose--singing">
            <path className="alpi-song-note" fill="#ffe89a" stroke="#183044" strokeWidth=".5" d="M28 7h5v2h-3v6h-1v1h-4v-3h3z" />
            <path className="alpi-song-note alpi-song-note--echo" fill="#9bead7" stroke="#183044" strokeWidth=".5" d="M2 5h3v2H4v4H0V9h2z" />
          </g>
          <g className="alpi-pose alpi-pose--pouting">
            <path className="alpi-pout-cheeks" fill="#ffabbc" stroke="#41324c" strokeWidth=".5" d="M26 15h2v1h2v2h-2v1h-2v-1h-2v-2h2zM2 15h2v1h2v2H4v1H2v-1H0v-2h2z" />
          </g>
        </svg>
      </a>
    </aside>
  )
}
