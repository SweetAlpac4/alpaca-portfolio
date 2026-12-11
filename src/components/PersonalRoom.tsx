import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLang } from '../i18n'
import type { RoomRenderer } from '../lib/personalRoom'
import { GameLibrary, type GameWorldId } from './GameWorlds'
import './PersonalRoom.css'

type Props = {
  current: GameWorldId | null
  onClose: () => void
  onTravel: (id: GameWorldId) => void
}

export function PersonalRoom({ current, onClose, onTravel }: Props) {
  const { t } = useLang()
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const laptop = useRef<HTMLButtonElement>(null)
  const screen = useRef<HTMLHeadingElement>(null)
  const renderer = useRef<RoomRenderer | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [view, setView] = useState<'room' | 'approaching' | 'laptop'>('room')
  const [lighting, setLighting] = useState<'sunset' | 'night'>('sunset')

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
      setView('room')
    }
    void import('../lib/personalRoom').then(({ createPersonalRoom }) => {
      if (disposed || !canvas.current) return
      renderer.current = createPersonalRoom(canvas.current, {
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        onReady: () => { if (!disposed) setStatus('ready') },
        onError: fail,
        onApproach: () => { if (!disposed) setView('approaching') },
        onLaptop: () => { if (!disposed) setView('laptop') },
        onLaptopPosition: (x, y) => {
          if (!laptop.current) return
          laptop.current.style.setProperty('--laptop-x', `${x}px`)
          laptop.current.style.setProperty('--laptop-y', `${y}px`)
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
    if (view === 'laptop') screen.current?.focus({ preventScroll: true })
  }, [view])

  function openLaptop() {
    if (status === 'unavailable') {
      setView('laptop')
      return
    }
    setView('approaching')
    renderer.current?.approachLaptop()
  }

  function backToRoom() {
    setView('room')
    renderer.current?.leaveLaptop()
    laptop.current?.focus({ preventScroll: true })
  }

  function changeLighting(mode: 'sunset' | 'night') {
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
