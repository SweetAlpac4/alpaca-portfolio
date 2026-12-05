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

// Images are linked from the official Guardian Tales Fan Kit for the demo.
const fanKitPoses = [
  { name: 'idle', url: 'https://lh3.googleusercontent.com/d/1nQ19xHSrCcEeyT7AszUI0keyhvWMNYSZ', flag: 1 },
  { name: 'cheer', url: 'https://lh3.googleusercontent.com/d/1QgQicRjsbv842XNA_PDTsHxJKQarOsKP', flag: 2 },
  { name: 'alpaca', url: 'https://lh3.googleusercontent.com/d/1pfxBVYFUKY3SW0LAalvNiDYcbWN6_fSe', flag: 4 },
] as const

function MayreelSprite({ demo, playing }: { demo: boolean; playing: boolean }) {
  const [loaded, setLoaded] = useState(0)
  return (
    <span className="mayreel" aria-hidden="true" data-playing={playing} data-idle-ready={Boolean(loaded & 1)} data-cycle={loaded === 7}>
      <span className="mayreel__fallback">
        <img src="/img/mayreel-jukebox.png" alt="" draggable={false} />
      </span>
      {demo && fanKitPoses.map(({ name, url, flag }) => (
        <span className={`mayreel__pose mayreel__pose--${name}`} key={name}>
          <img src={url} alt="" draggable={false} referrerPolicy="no-referrer" onLoad={() => setLoaded(bits => bits | flag)} />
        </span>
      ))}
    </span>
  )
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
        <MayreelSprite demo={demo} playing={track.playing} />
      </a>
    </aside>
  )
}
