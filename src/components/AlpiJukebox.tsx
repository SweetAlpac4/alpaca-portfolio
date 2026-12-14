import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import './AlpiJukebox.css'

type Track = {
  title: string
  artist: string
  url: string | null
  playing: boolean
}

const refreshInterval = 5_000
const retryInterval = 30_000
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/+$/, '')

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

function MayreelSprite({ demo, playing, working }: { demo: boolean; playing: boolean; working: boolean }) {
  const [loaded, setLoaded] = useState(0)
  const sleeping = !playing && !working
  return (
    <span className="mayreel" aria-hidden="true" data-playing={playing} data-working={working} data-sleeping={sleeping} data-idle-ready={Boolean(loaded & 1)} data-cycle={loaded === 7}>
      <span className="mayreel__fallback">
        <img src="/img/mayreel-jukebox.png" alt="" draggable={false} />
      </span>
      {demo && fanKitPoses.map(({ name, url, flag }) => (
        <span className={`mayreel__pose mayreel__pose--${name}`} key={name}>
          <img src={url} alt="" draggable={false} referrerPolicy="no-referrer" onLoad={() => setLoaded(bits => bits | flag)} />
        </span>
      ))}
      {(playing || sleeping) && <span className="mayreel__expression" />}
      {working && <span className="mayreel__keyboard" />}
    </span>
  )
}

async function loadSpotify(signal: AbortSignal) {
  const response = await fetch('/api/jukebox', { signal })
  if (response.status === 204) return null
  if (response.status === 503) return undefined
  if (!response.ok) throw new Error('Spotify status unavailable')
  const data: unknown = await response.json()
  return isTrack(data) ? data : undefined
}

async function loadWorkPresence(signal: AbortSignal) {
  const response = await fetch(`${supabaseUrl}/functions/v1/jukebox-work-presence`, { signal })
  if (!response.ok) throw new Error('Work status unavailable')
  return (await response.json())?.working === true
}

function useVisibleStatus<T>(load: (signal: AbortSignal) => Promise<T>, enabled: boolean) {
  const [status, setStatus] = useState<T>()

  useEffect(() => {
    if (!enabled) return
    let request: AbortController | null = null
    let timer: number | undefined

    async function refresh() {
      window.clearTimeout(timer)
      if (document.hidden) return
      request?.abort()
      const controller = new AbortController()
      request = controller
      let delay = refreshInterval
      try {
        const next = await load(controller.signal)
        if (!controller.signal.aborted) setStatus(next)
      } catch {
        if (!controller.signal.aborted) setStatus(undefined)
        delay = retryInterval
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, delay)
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
      request?.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [enabled, load])

  return status
}

export function AlpiJukebox() {
  const { lang } = useLang()
  const id = lang === 'id'
  const demo = new URLSearchParams(window.location.search).get('jukebox') === 'demo'
  const livePlayback = useVisibleStatus(loadSpotify, !demo)
  const working = useVisibleStatus(loadWorkPresence, !demo && Boolean(supabaseUrl)) === true
  const playback = demo ? demoTrack : livePlayback

  if (playback === undefined && !working) return null

  const track = playback?.playing ? playback : null
  const status = demo ? (id ? 'Spotify Nabil · Demo' : 'Nabil’s Spotify · Demo')
    : working && track ? (id ? 'Nabil lagi dengerin sambil kerja' : 'Nabil is listening and working')
    : working ? (id ? 'Nabil lagi kerja' : 'Nabil is working')
    : track ? (id ? 'Nabil lagi dengerin' : 'Nabil is listening')
    : (id ? 'Mayreel lagi tidur' : 'Mayreel is asleep')
  const playbackState = track ? 'playing' : working ? 'working' : 'sleeping'
  const open = id ? 'Mayreel: buka di Spotify (tab baru)' : 'Mayreel: open in Spotify (new tab)'
  const sprite = <MayreelSprite demo={demo} playing={Boolean(track)} working={working} />

  return (
    <aside className="alpi-jukebox" data-playback={playbackState} aria-label={status}>
      <svg className="alpi-jukebox__spotify" viewBox="0 0 24 24" role="img" aria-label="Spotify">
        <path fill="currentColor" d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm5.5 17.3a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.1-10.56-1.15a.75.75 0 1 1-.33-1.46c4.58-1.04 8.5-.6 11.67 1.33.35.22.46.67.25 1.03Zm1.47-3.27a.93.93 0 0 1-1.28.3c-3.22-1.98-8.13-2.55-11.94-1.4a.93.93 0 1 1-.54-1.78c4.35-1.32 9.76-.68 13.45 1.59.44.27.58.84.31 1.29Zm.13-3.4C15.23 8.33 8.84 8.11 5.14 9.23a1.12 1.12 0 0 1-.65-2.15c4.24-1.29 11.3-1.04 15.75 1.6a1.12 1.12 0 1 1-1.14 1.95Z" />
      </svg>
      {track ? (
        <>
          <div className="alpi-jukebox__info">
            <p className="alpi-jukebox__meta" aria-hidden="true">{status}</p>
            <p
              key={JSON.stringify([track.url, track.title, track.artist])}
              className="alpi-jukebox__song"
              title={`${track.title} · ${track.artist}`}
            >
              {track.title}<span className="alpi-jukebox__artist"> · {track.artist}</span>
            </p>
          </div>
          <a className="alpi-jukebox__portrait alpi-jukebox__open" href={track.url ?? 'https://open.spotify.com/'} target="_blank" rel="noreferrer" aria-label={open} title={open}>
            {sprite}
          </a>
        </>
      ) : (
        <>
          <p className="alpi-jukebox__info alpi-jukebox__song" aria-hidden="true">{status}</p>
          <span className="alpi-jukebox__portrait">{sprite}</span>
        </>
      )}
    </aside>
  )
}
