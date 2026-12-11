import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLang } from '../i18n'
import type { RoomLighting, RoomRenderer } from '../lib/personalRoom'
import { GameLibrary, type GameWorldId } from './GameWorlds'
import './PersonalRoom.css'

type Props = {
  current: GameWorldId | null
  onClose: () => void
  onTravel: (id: GameWorldId) => void
}
type View = 'room' | 'approaching' | 'laptop'

export function PersonalRoom({ current, onClose, onTravel }: Props) {
  const { t } = useLang()
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const laptop = useRef<HTMLButtonElement>(null)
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
    return () => panel?.close()
  }, [])

  useEffect(() => {
    let disposed = false
    const fail = () => {
      if (disposed) return
      setStatus('unavailable')
      setView(current => current === 'approaching' ? 'laptop' : current)
    }
    void import('../lib/personalRoom').then(({ createPersonalRoom }) => {
      if (disposed || !canvas.current) return
      renderer.current = createPersonalRoom(canvas.current, {
        onReady: () => { if (!disposed) setStatus('ready') },
        onError: fail,
        onApproach: () => { if (!disposed) setView('approaching') },
        onLaptop: () => { if (!disposed) setView('laptop') },
        onLaptopPosition: (x, y) => {
          if (!laptop.current) return
          laptop.current.style.setProperty('--laptop-x', `${x}px`)
          laptop.current.style.setProperty('--laptop-y', `${y}px`)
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

  function openLaptop() {
    if (status === 'unavailable') {
      setView('laptop')
      return
    }
    renderer.current?.approachLaptop()
  }

  function backToRoom() {
    setView('room')
    renderer.current?.leaveLaptop()
  }

  function changeLighting(mode: RoomLighting) {
    setLighting(mode)
    renderer.current?.setLighting(mode)
  }

  return (
    <dialog ref={dialog} className="personal-room" aria-labelledby="personal-room-title"
      data-view={view} data-status={status}
      onCancel={event => {
        event.preventDefault()
        if (view === 'room') onClose()
        else backToRoom()
      }}>
      <canvas ref={canvas} className="personal-room__canvas" aria-hidden="true" />
      <header className="personal-room__header">
        <h2 id="personal-room-title">{t('room_title')}</h2>
        <button type="button" className="mc-btn mc-btn--ghost" onClick={onClose}>{t('room_leave')} <span aria-hidden="true">×</span></button>
      </header>

      <button ref={laptop} type="button" className="personal-room__laptop"
        hidden={view !== 'room' || status === 'loading'} onClick={openLaptop}>
        {t('room_laptop')} <span aria-hidden="true">↗</span>
      </button>

      {view === 'laptop' && (
        <section className="personal-room__computer" aria-labelledby="room-games-title">
          <header className="personal-room__desktop-bar">
            <h3 ref={screen} id="room-games-title" tabIndex={-1}>{t('minigames')}</h3>
            <button type="button" className="mc-btn mc-btn--ghost" onClick={backToRoom}>← {t('room_back')}</button>
          </header>
          <GameLibrary current={current} onTravel={onTravel} />
          <p className="personal-room__saved">{t('room_saved')}</p>
        </section>
      )}

      {status !== 'ready' && view !== 'laptop' && (
        <p className="personal-room__status" role="status">{t(status === 'loading' ? 'room_loading' : 'room_unavailable')}</p>
      )}
      <footer className="personal-room__footer">
        <p aria-live="polite">{view === 'approaching' ? t('room_booting') : view === 'room' && status === 'ready' ? t('room_hint') : ''}</p>
        {view === 'approaching' && (
          <button ref={cancelApproach} type="button" className="mc-btn mc-btn--ghost" onClick={backToRoom}>← {t('room_back')}</button>
        )}
        {view === 'room' && status === 'ready' && (
          <div className="personal-room__lighting" role="group" aria-label={t('room_lighting')}>
            <button type="button" aria-pressed={lighting === 'sunset'} onClick={() => changeLighting('sunset')}>{t('room_sunset')}</button>
            <button type="button" aria-pressed={lighting === 'night'} onClick={() => changeLighting('night')}>{t('room_night')}</button>
          </div>
        )}
      </footer>
    </dialog>
  )
}
