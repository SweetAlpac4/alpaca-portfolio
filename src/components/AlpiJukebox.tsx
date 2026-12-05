import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import './AlpiJukebox.css'

type Track = {
  title: string
  artist: string
  image: string | null
  url: string | null
  playing: boolean
}

const demoTrack: Track = {
  title: 'Sweden',
  artist: 'C418',
  image: null,
  url: 'https://www.last.fm/music/C418/_/Sweden',
  playing: true,
}

function isTrack(value: unknown): value is Track {
  if (!value || typeof value !== 'object') return false
  const track = value as Track
  return typeof track.title === 'string' && typeof track.artist === 'string' &&
    typeof track.playing === 'boolean' &&
    (track.image === null || (typeof track.image === 'string' && track.image.startsWith('https://lastfm.freetls.fastly.net/'))) &&
    (track.url === null || (typeof track.url === 'string' && track.url.startsWith('https://www.last.fm/music/')))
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
        // Keep the last track on a transient failure, but don't claim it is still playing.
        if (!controller.signal.aborted) setTrack(previous => previous && { ...previous, playing: false })
      } finally {
        if (!stopped && !controller.signal.aborted) timer = window.setTimeout(refresh, 60_000)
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

  const status = demo ? (id ? 'Demo · contoh lagu' : 'Demo · sample track')
    : track.playing ? (id ? 'Sedang diputar' : 'Now playing')
      : (id ? 'Terakhir diputar' : 'Last played')

  return (
    <aside className="alpi-jukebox" aria-label="Alpi’s Jukebox" data-playing={track.playing}>
      <span className="alpi-jukebox__cover" aria-hidden="true">
        <svg viewBox="0 0 16 16" fill="none" shapeRendering="crispEdges">
          <path fill="currentColor" d="M3 2h10v2h2v9h-2v2H3v-2H1V4h2zm3 4v5h5V6z" />
          <path fill="#ffdf89" d="M7 7h3v3H7z" />
        </svg>
        {track.image && <img src={track.image} alt="" width="44" height="44" onError={event => { event.currentTarget.hidden = true }} />}
      </span>
      <div className="alpi-jukebox__info">
        <p className="alpi-jukebox__label">Alpi’s Jukebox <span>· {status}</span></p>
        <p className="alpi-jukebox__song">
          {track.url ? <a href={track.url} target="_blank" rel="noreferrer" title={track.title}>{track.title}<span className="sr-only"> (Last.fm)</span></a>
            : <strong title={track.title}>{track.title}</strong>}
          <span className="alpi-jukebox__artist" title={track.artist}>{track.artist}</span>
        </p>
      </div>
      <span className="alpi-jukebox__signal" aria-hidden="true"><i /><i /><i /></span>
    </aside>
  )
}
