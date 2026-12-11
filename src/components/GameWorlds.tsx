import { useCallback, useEffect, useLayoutEffect, useRef, useState, type AnimationEvent, type CSSProperties, type Ref } from 'react'
import { useLang, type TranslationKey } from '../i18n'
import { ROD_BY_ID } from '../lib/fishing'
import { SKY_ART, WORLD_ART, PASSAGE_ENTRY_MS, PASSAGE_SCULK_MS, FURNACE_ENTRY_MS, NETHER_ENTRY_MS, FLIGHT_ENTRY_MS, FISHING_ENTRY_MS } from '../lib/worldArt'
import { AUDIO_FILES } from '../lib/audio'
import { WorldCanvas } from './WorldCanvas'
import { DimensionLoadingScreen } from './LoadingScreen'
import { RodIcon } from './FishingIcons'
import { MusicControls, useMusic } from './MusicPlayer'
import { PickaxeIcon } from './OreIcons'
import { PixelIcon } from './PixelIcon'

type Destination = {
  id: keyof typeof WORLD_ART
  title: TranslationKey
  place: TranslationKey
  action: TranslationKey
}

const DESTINATIONS = [
  { id: 'fishing', title: 'fishing', place: 'map_lake', action: 'map_fish' },
  { id: 'cave', title: 'map_cave_game', place: 'nav_cave', action: 'map_mine' },
  { id: 'silent-steps', title: 'map_silent_steps', place: 'nav_deepdark', action: 'map_walk' },
  { id: 'furnace', title: 'map_furnace', place: 'nav_deepdark', action: 'map_forge' },
  { id: 'nether', title: 'map_brewmaster', place: 'brew_location', action: 'map_brew' },
  { id: 'flight', title: 'flight_title', place: 'nav_end', action: 'map_fly' },
] as const satisfies readonly Destination[]

export type GameWorldId = typeof DESTINATIONS[number]['id']

function DestinationIcon({ id }: { id: GameWorldId }) {
  if (id === 'fishing') return <RodIcon rod={ROD_BY_ID.basic} />
  if (id === 'cave') return <PickaxeIcon tier="iron" />
  if (id === 'silent-steps') return <PixelIcon name="sculk" />
  if (id === 'furnace') return <PixelIcon name="chest" />
  if (id === 'nether') return <PixelIcon name="blaze" />
  return <PixelIcon name="scale" />
}

function MapGlyph() {
  return <span className="map-glyph" aria-hidden="true"><i /><i /><i /></span>
}

export function MapButton({ onClick, buttonRef }: { onClick: () => void; buttonRef?: Ref<HTMLButtonElement> }) {
  const { t } = useLang()
  return (
    <button ref={buttonRef} type="button" className="mc-btn game-map-toggle" aria-haspopup="dialog" aria-keyshortcuts="M" onClick={onClick}>
      <MapGlyph />
      {t('minigames')}
    </button>
  )
}

export function GameMap({ current, onClose, onTravel }: {
  current: GameWorldId | null
  onClose: () => void
  onTravel: (id: GameWorldId) => void
}) {
  const { t } = useLang()
  const dialog = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const panel = dialog.current
    panel?.showModal()
    return () => panel?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="game-map"
      aria-labelledby="game-map-title"
      onCancel={event => { event.preventDefault(); onClose() }}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className="game-map__sheet">
        <header className="game-map__head">
          <MapGlyph />
          <div className="game-map__heading"><h2 id="game-map-title">{t('map_title')}</h2><p>{t('map_hint')}</p></div>
          <button type="button" className="mc-btn game-map__close" aria-label={t('close')} onClick={onClose}>×</button>
        </header>
        <ol className="game-map__trail">
          <li className="game-map__landscape" aria-hidden="true"><WorldCanvas scene="atlas" /></li>
          {DESTINATIONS.map(({ id, title, place }) => (
            <li key={id} className="game-map__stop" data-destination={id}>
              <button type="button" onClick={() => onTravel(id)} aria-current={current === id ? 'location' : undefined}>
                <span className="game-map__pin"><DestinationIcon id={id} /></span>
                <span className="game-map__label"><small>{current === id ? t('map_here') : t(place)}</small><strong>{t(title)}</strong></span>
                <span className="game-map__arrow" aria-hidden="true">↗</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </dialog>
  )
}

export type TravelEffect = 'sky' | 'nether' | 'flight'

export function WorldTravel({ effect, ready, onFinish, onCovered }: { effect: TravelEffect; ready: boolean; onFinish: () => void; onCovered: () => void }) {
  const [progress, setProgress] = useState(0)
  const finish = useRef(onFinish)
  const cover = useRef(onCovered)
  finish.current = onFinish
  cover.current = onCovered

  useEffect(() => {
    const complete = () => { cover.current(); finish.current() }
    if (effect !== 'sky') {
      const started = performance.now()
      const progressTimer = window.setInterval(() => {
        setProgress(Math.min(100, Math.floor((performance.now() - started) / 26)))
      }, 65)
      const coveredTimer = window.setTimeout(() => cover.current(), 150)
      const timer = window.setTimeout(complete, 3200)
      return () => { window.clearInterval(progressTimer); window.clearTimeout(timer); window.clearTimeout(coveredTimer) }
    }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const changed = () => { if (media.matches) complete() }
    changed()
    media.addEventListener('change', changed)
    // Fallback for interrupted CSS animations and background tabs.
    const coveredTimer = window.setTimeout(() => cover.current(), 300)
    const timer = window.setTimeout(complete, 2600)
    return () => { media.removeEventListener('change', changed); window.clearTimeout(timer); window.clearTimeout(coveredTimer) }
  }, [effect])

  const completeAnimation = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return
    onCovered()
    onFinish()
  }

  if (effect !== 'sky') return <DimensionLoadingScreen dimension={effect} progress={ready ? progress : 0} />

  return <div className="sky-descent" aria-hidden="true" onAnimationEnd={completeAnimation}>
    <div className="sky-descent__view"><img src={SKY_ART} alt="" /><div className="sky-descent__sun" /></div>
    <div className="sky-descent__clouds">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</div>
    <div className="sky-descent__wind">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>
    <div className="sky-descent__veil" />
  </div>
}

export function GameWorld({ id, covered, mapOpen, hasWardenRod, soulFlame, dragonReturns, onMap, onBook, onLeave, onPlay }: {
  id: GameWorldId
  covered: boolean
  mapOpen: boolean
  hasWardenRod: boolean
  soulFlame: boolean
  dragonReturns: boolean
  onMap: () => void
  onBook: () => void
  onLeave: () => void
  onPlay: () => void
}) {
  const { t } = useLang()
  const { muted, volume, suspend, resume } = useMusic()
  const { title, place, action } = DESTINATIONS.find(destination => destination.id === id)!
  const world = useRef<HTMLElement>(null)
  const play = useRef<HTMLButtonElement>(null)
  const [entering, setEntering] = useState<'fishing' | 'mine' | 'passage' | 'furnace' | 'nether' | 'flight' | null>(null)
  const entryPending = useRef(false)
  const entryAudio = useRef<{ sculk: HTMLAudioElement; emerge: HTMLAudioElement } | null>(null)
  const entryTimers = useRef<number[]>([])

  const stopEntryAudio = useCallback(() => {
    for (const timer of entryTimers.current) window.clearTimeout(timer)
    entryTimers.current = []
    const audio = entryAudio.current
    if (!audio) return
    for (const el of [audio.sculk, audio.emerge]) {
      el.pause()
      el.currentTime = 0
    }
  }, [])

  const finishEntry = useCallback(() => {
    if (!entryPending.current) return
    entryPending.current = false
    stopEntryAudio()
    onPlay()
  }, [onPlay, stopEntryAudio])

  // Preload the entrance sounds so the first frame and the audio start together.
  useEffect(() => {
    if (id !== 'silent-steps') return
    const sculk = new Audio(AUDIO_FILES.sculk)
    const emerge = new Audio(AUDIO_FILES.emerge)
    for (const el of [sculk, emerge]) {
      el.preload = 'auto'
      el.volume = 0
    }
    entryAudio.current = { sculk, emerge }
    return () => {
      entryAudio.current = null
      for (const el of [sculk, emerge]) {
        el.pause()
        el.removeAttribute('src')
        el.load()
      }
    }
  }, [id])

  const startGame = () => {
    if (entryPending.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onPlay()
      return
    }
    if (id === 'fishing' || id === 'furnace' || id === 'nether' || id === 'flight') {
      entryPending.current = true
      setEntering(id)
      return
    }
    if (id === 'silent-steps') {
      const audio = entryAudio.current
      if (audio) {
        const level = muted ? 0 : Math.min(1, volume * 1.5)
        for (const el of [audio.sculk, audio.emerge]) {
          el.currentTime = 0
          el.volume = level
        }
        void audio.sculk.play().catch(() => {})
        entryTimers.current.push(window.setTimeout(() => {
          void audio.emerge.play().catch(() => {})
        }, PASSAGE_SCULK_MS))
      }
      suspend()
      entryPending.current = true
      setEntering('passage')
      return
    }
    const panel = world.current
    const canvas = panel?.querySelector('canvas')
    if (!panel || !canvas) { onPlay(); return }
    // Map the tunnel's logical pixel center through the canvas's cover crop.
    const { width, height } = canvas.getBoundingClientRect()
    const scale = Math.max(width / 640, height / 360)
    const position = getComputedStyle(canvas).objectPosition.split(' ').map(value => parseFloat(value) / 100)
    const x = 444 * scale + (width - 640 * scale) * position[0]
    const y = 182 * scale + (height - 360 * scale) * (position[1] ?? .5)
    panel.style.setProperty('--mine-x', `${x}px`)
    panel.style.setProperty('--mine-y', `${y}px`)
    panel.style.setProperty('--mine-dx', `${width / 2 - x}px`)
    panel.style.setProperty('--mine-dy', `${height / 2 - y}px`)
    entryPending.current = true
    setEntering('mine')
  }

  useEffect(() => () => {
    stopEntryAudio()
    resume()
  }, [stopEntryAudio, resume])

  useEffect(() => {
    if (!entering || !entryPending.current) return
    const entryTimeout = {
      fishing: FISHING_ENTRY_MS,
      mine: 1200,
      passage: PASSAGE_ENTRY_MS,
      furnace: FURNACE_ENTRY_MS + 200,
      nether: NETHER_ENTRY_MS + 200,
      flight: FLIGHT_ENTRY_MS + 200,
    }
    const timer = window.setTimeout(finishEntry, entryTimeout[entering])
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const reduced = () => { if (media.matches) finishEntry() }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !entryPending.current) return
      event.preventDefault()
      entryPending.current = false
      stopEntryAudio()
      resume()
      setEntering(null)
    }
    media.addEventListener('change', reduced)
    window.addEventListener('keydown', escape)
    return () => {
      window.clearTimeout(timer)
      media.removeEventListener('change', reduced)
      window.removeEventListener('keydown', escape)
    }
  }, [entering, finishEntry, resume, stopEntryAudio])

  useLayoutEffect(() => {
    if (!covered && !entryPending.current) setEntering(null)
  }, [covered])

  useLayoutEffect(() => {
    if (world.current) world.current.inert = covered || !!entering
    if (!covered && !mapOpen && !entering) play.current?.focus({ preventScroll: true })
  }, [covered, mapOpen, entering])

  return (
    <section ref={world} className="game-world" data-destination={id} data-entering-fishing={entering === 'fishing'} data-entering-mine={entering === 'mine'} data-entering-passage={entering === 'passage'} data-entering-furnace={entering === 'furnace'} data-entering-nether={entering === 'nether'} data-entering-flight={entering === 'flight'} aria-labelledby="game-world-title">
      <div className="game-world__terrain" aria-hidden="true">
        <WorldCanvas scene={id} paused={covered || mapOpen} fishingEntry={entering === 'fishing'} passageEntry={entering === 'passage'} furnaceEntry={entering === 'furnace'} netherEntry={entering === 'nether'} flightEntry={entering === 'flight'} hasWardenRod={hasWardenRod} soulFlame={soulFlame} dragonReturns={dragonReturns} />
      </div>
      <div className="game-world__shade" aria-hidden="true" />
      <div className="game-world__controls">
        <MapButton onClick={onMap} />
        <button type="button" className="mc-btn mc-btn--ghost game-world__back" onClick={onLeave}>{t('map_back_portfolio')}</button>
        <button type="button" className="mc-btn mc-btn--ghost game-world__book" aria-label={t('achievement_book')} aria-keyshortcuts="E" onClick={onBook}><PixelIcon name="book" /></button>
      </div>
      <div className="game-world__arrival">
        <p className="eyebrow">{t(place)}</p>
        <h2 id="game-world-title">{t(title)}</h2>
        <button ref={play} type="button" className="mc-btn game-world__play" onClick={startGame}><DestinationIcon id={id} />{t(action)}</button>
      </div>
      <MusicControls />
      {entering && entering !== 'fishing' && <div
        className={entering === 'flight' ? 'flight-entry-veil' : entering === 'mine' ? 'mine-entry-veil' : (entering === 'furnace' || entering === 'nether') ? 'furnace-entry-veil' : 'passage-entry-veil'}
        style={entering === 'flight' ? { '--flight-entry-ms': `${FLIGHT_ENTRY_MS}ms` } as CSSProperties : entering === 'passage' ? { '--passage-entry-ms': `${PASSAGE_ENTRY_MS}ms` } as CSSProperties : (entering === 'furnace' || entering === 'nether') ? { '--furnace-entry-ms': `${entering === 'furnace' ? FURNACE_ENTRY_MS : NETHER_ENTRY_MS}ms` } as CSSProperties : undefined}
        aria-hidden="true"
        onAnimationEnd={finishEntry}
      />}
    </section>
  )
}
