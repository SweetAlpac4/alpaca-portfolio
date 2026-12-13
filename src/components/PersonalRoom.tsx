import { RoomMusic } from './RoomMusic'
import { RoomDiary } from './RoomDiary'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SunIcon, MoonIcon, ExitIcon, GridIcon } from '@radix-ui/react-icons'
import wallpaperUrl from '../assets/room/laptop-wallpaper.jpg'
import { useLang } from '../i18n'
import type { RoomLighting, RoomRenderer } from '../lib/personalRoom'
import { GameWorld, GameLibrary, type GameWorldId } from './GameWorlds'
import { FishingGame } from './FishingGame'
import { CaveGame } from './CaveGame'
import { DeepDarkGame } from './DeepDarkGame'
import { NetherGame } from './NetherGame'
import { EndFlightGame } from './EndFlightGame'
import { LaptopViewport } from './LaptopViewport'
import { useFishing } from './FishingProvider'
import { useNether } from './NetherProvider'
import { RoomLoader } from './RoomLoader'
import { ROOM_HOTSPOTS, type RoomHotspotId } from '../lib/roomHotspots'
import { RoomObjectInspect } from './RoomObjectInspect'
import './PersonalRoom.css'

type Props = {
  current: GameWorldId | null
  onClose: () => void
  onTravel: (id: GameWorldId) => void
}
type View = 'room' | 'approaching' | 'laptop'

export function PersonalRoom({ current, onClose }: Props) {
  const { t } = useLang()
  const { state: fishing } = useFishing()
  const { state: nether } = useNether()
  const [playing, setPlaying] = useState(false)
  const [game, setGame] = useState<GameWorldId | null>(null)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const selectGame = (id: GameWorldId | null) => { setPlaying(false); setGame(id) }
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const plush = useRef<HTMLButtonElement>(null)
  const laptop = useRef<HTMLButtonElement>(null)
  const hotspots = useRef(new Map<RoomHotspotId, HTMLButtonElement>())
  const [inspecting, setInspecting] = useState<RoomHotspotId | null>(null)
  const inspectedObject = ROOM_HOTSPOTS.find(object => object.id === inspecting)
  const screen = useRef<HTMLHeadingElement>(null)
  const cancelApproach = useRef<HTMLButtonElement>(null)
  const renderer = useRef<RoomRenderer | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [view, setView] = useState<View>('room')
  const previousView = useRef<View>('room')
  const [lighting, setLighting] = useState<RoomLighting>('sunset')

  useLayoutEffect(() => {
    const panel = dialog.current
    panel?.showModal()
    panel?.focus({ preventScroll: true })
    return () => panel?.close()
  }, [])

  useEffect(() => {
    let disposed = false
    const openedAt = performance.now()
    let readyTimer: number | undefined
    const fail = () => {
      if (disposed) return
      window.clearTimeout(readyTimer)
      setStatus('unavailable')
      setView(current => current === 'approaching' ? 'laptop' : current)
    }
    void import('../lib/personalRoom').then(({ createPersonalRoom }) => {
      if (disposed || !canvas.current) return
      renderer.current = createPersonalRoom(canvas.current, {
        onReady: () => {
          if (disposed) return
          readyTimer = window.setTimeout(() => { if (!disposed) setStatus('ready') }, Math.max(0, 4500 - (performance.now() - openedAt)))
        },
        onError: fail,
        onApproach: () => { if (!disposed) setView('approaching') },
        onLaptop: () => { if (!disposed) setView('laptop') },
        onPlushPosition: (x, y) => {
          plush.current?.style.setProperty('left', `${x}px`)
          plush.current?.style.setProperty('top', `${y}px`)
        },
        onLaptopPosition: (x, y) => {
          if (!laptop.current) return
          laptop.current.style.setProperty('--laptop-x', `${x}px`)
          laptop.current.style.setProperty('--laptop-y', `${y}px`)
        },
        onHotspotPosition: (id, x, y, width, height, visible) => {
          const node = hotspots.current.get(id)
          if (!node) return
          Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`, visibility: visible ? 'visible' : 'hidden' })
        },
        onHotspot: id => {
          if (disposed) return
          hotspots.current.get(id)?.focus({ preventScroll: true })
          setInspecting(id)
        },
        onScreenBounds: (left, top, width, height) => {
          const style = dialog.current?.style
          if (!style) return
          style.setProperty('--screen-left', `${left}px`)
          style.setProperty('--screen-top', `${top}px`)
          style.setProperty('--screen-width', `${width}px`)
          style.setProperty('--screen-height', `${height}px`)
        },
      })
    }).catch(fail)
    return () => {
      disposed = true
      window.clearTimeout(readyTimer)
      renderer.current?.dispose()
      renderer.current = null
    }
  }, [])

  useLayoutEffect(() => {
    if (view === previousView.current) return
    const target = view === 'laptop' ? screen : view === 'approaching' ? cancelApproach : laptop
    target.current?.focus({ preventScroll: true })
    previousView.current = view
  }, [view])

  useLayoutEffect(() => {
    if (view === 'laptop') screen.current?.focus({ preventScroll: true })
  }, [libraryOpen])

  function openLaptop() {
    if (status === 'unavailable') {
      setView('laptop')
      return
    }
    renderer.current?.approachLaptop()
  }

  function backToRoom() {
    setLibraryOpen(false)
    setView('room')
    renderer.current?.leaveLaptop()
  }

  function changeLighting(mode: RoomLighting) {
    setLighting(mode)
    renderer.current?.setLighting(mode)
  }

  return (
    <dialog ref={dialog} tabIndex={-1} className="personal-room" aria-labelledby="personal-room-title"
      data-view={view} data-status={status} data-lighting={lighting} data-inspecting={!!inspecting}
      onCancel={event => {
        event.preventDefault()
        if (inspecting) setInspecting(null)
        else if (game) selectGame(null)
        else if (view === 'laptop' && libraryOpen) setLibraryOpen(false)
        else if (view === 'room') onClose()
        else backToRoom()
      }}>
      <canvas ref={canvas} className="personal-room__canvas" aria-hidden="true" />
      <header className="personal-room__header">
        <h2 id="personal-room-title">{t('room_title')}</h2>
        <button type="button" className="mc-btn mc-btn--ghost personal-room__exit" aria-label={t('room_leave')} title={t('room_leave')} onClick={onClose}><ExitIcon width={17} height={17} aria-hidden="true" /></button>
      </header>

      <button ref={plush} className="personal-room__plush" aria-label="Squish Mayrell" title="Squish Mayrell" hidden={view !== 'room' || status !== 'ready'} onClick={() => renderer.current?.squish()} />
      <button ref={laptop} type="button" className="personal-room__laptop"
        aria-label={t('room_laptop')} hidden={view !== 'room' || status === 'loading'} onClick={openLaptop}>
        <span>{t('room_laptop')}</span>
      </button>
      {ROOM_HOTSPOTS.map(object => <button key={object.id} type="button" className="personal-room__hotspot" data-hotspot={object.id}
        ref={node => { if (node) hotspots.current.set(object.id, node); else hotspots.current.delete(object.id) }}
        hidden={view !== 'room' || status !== 'ready'} aria-label={t(object.label)} aria-haspopup="dialog"
        onPointerDown={event => renderer.current?.beginPointer(event.nativeEvent)}
        onClick={event => { if (event.detail === 0) setInspecting(object.id) }} />)}

      {view === 'laptop' && (
        <section className="personal-room__computer" data-game-open={!!game} data-app={libraryOpen ? 'games' : 'desktop'} aria-labelledby="room-games-title">
          {!libraryOpen && <div className="personal-room__wallpaper"><img src={wallpaperUrl} alt="" draggable={false} onError={event => { event.currentTarget.hidden = true }} /></div>}
          <header className="personal-room__desktop-bar">
            <h3 ref={screen} id="room-games-title" tabIndex={-1}>{t(libraryOpen ? 'minigames' : 'room_desktop')}</h3>
            {!playing && <button type="button" className="mc-btn mc-btn--ghost" onClick={game ? () => selectGame(null) : libraryOpen ? () => setLibraryOpen(false) : backToRoom}>← {t(game ? 'minigames' : libraryOpen ? 'room_desktop' : 'room_back')}</button>}
          </header>
          {!libraryOpen ? <div className="personal-room__shortcuts">
            <button type="button" className="personal-room__shortcut" onClick={() => setLibraryOpen(true)}>
              <GridIcon width={32} height={32} aria-hidden="true" /><span>{t('minigames')}</span>
            </button>
          </div> : game ? <LaptopViewport><div className="personal-room__game" key={game}>
            {!playing ? <GameWorld id={game} covered={false} mapOpen={false}
              hasWardenRod={fishing.rods.includes('warden')} soulFlame={nether.soulFlame} dragonReturns={false}
              onMap={() => selectGame(null)} onBook={() => {}} onLeave={() => selectGame(null)} onPlay={() => setPlaying(true)} /> : <>
            {game === 'fishing' && <FishingGame onClose={() => selectGame(null)} onGoToNether={() => selectGame('nether')} />}
            {game === 'cave' && <CaveGame onClose={() => selectGame(null)} />}
            {(game === 'silent-steps' || game === 'furnace') && <DeepDarkGame entry={game} onClose={() => selectGame(null)} onTravel={selectGame} />}
            {game === 'nether' && <NetherGame onClose={() => selectGame(null)} onGoToFishing={() => selectGame('fishing')} />}
            {game === 'flight' && <EndFlightGame onClose={() => selectGame(null)} onHome={() => selectGame(null)} />}
          </>}</div></LaptopViewport> : <GameLibrary current={current} onTravel={selectGame} />}
          {libraryOpen && <p className="personal-room__saved">{t('room_saved')}</p>}
        </section>
      )}

      {status !== 'ready' && view !== 'laptop' && (
        <div className="personal-room__status" role="status">{status === 'loading' && <RoomLoader />}<p>{t(status === 'loading' ? 'room_loading' : 'room_unavailable')}</p></div>
      )}
      <footer className="personal-room__footer">
        {view === 'approaching' && <p aria-live="polite">{t('room_booting')}</p>}
        {view === 'approaching' && (
          <button ref={cancelApproach} type="button" className="mc-btn mc-btn--ghost" onClick={backToRoom}>← {t('room_back')}</button>
        )}
        {view === 'room' && status === 'ready' && (
          <div className="personal-room__lighting">
            <button type="button"
              aria-label={t(lighting === 'sunset' ? 'room_night' : 'room_sunset')}
              title={t(lighting === 'sunset' ? 'room_night' : 'room_sunset')}
              onClick={() => changeLighting(lighting === 'sunset' ? 'night' : 'sunset')}>
              {lighting === 'sunset' ? <SunIcon width={19} height={19} aria-hidden="true" /> : <MoonIcon width={19} height={19} aria-hidden="true" />}
            </button>
          </div>
        )}
      </footer>
      <RoomMusic open={inspecting === 'music'} onClose={() => setInspecting(null)} gameActive={playing} />
      {inspectedObject && inspectedObject.id !== 'music' && (inspectedObject.id === 'diary'
        ? <RoomDiary onClose={() => setInspecting(null)} />
        : <RoomObjectInspect object={inspectedObject} onClose={() => setInspecting(null)} />)}
    </dialog>
  )
}
