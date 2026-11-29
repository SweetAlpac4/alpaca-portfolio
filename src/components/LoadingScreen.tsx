import { useTouchControls } from '../hooks/useTouchControls'
import { useEffect, useRef, useState } from 'react'
import { useLang } from '../i18n'
import { ENTRY_ASSET_COUNT, preloadEntryAssets } from '../lib/preload'

type Props = {
  ready: boolean
  onPlay: () => void
  onEnter: () => void
}

const TIP_KEYS = [
  'loading_tip_1',
  'loading_tip_2',
  'loading_tip_3',
  'loading_tip_4',
  'loading_tip_5',
] as const

function LoadingProgress({ progress, label }: { progress: number; label: string }) {
  return <>
    <div className="loading__bar" role="progressbar" aria-valuenow={progress} aria-label={label}>
      <div className="loading__fill" style={{ width: `${progress}%` }} />
    </div>
    <p className="loading__pct" aria-hidden="true">{progress}%</p>
  </>
}

export function DimensionLoadingScreen({ dimension, progress }: { dimension: 'nether' | 'flight'; progress: number }) {
  const { t } = useLang()

  return (
    <div className="loading loading--dimension" data-dimension={dimension}>
      <div className="loading__panel">
        <h2 className="loading__logo">{t(dimension === 'nether' ? 'nav_nether' : 'nav_end')}</h2>
        <p className="loading__sub" role="status">{t('loading_world')}</p>
        <LoadingProgress progress={progress} label={t('loading_world')} />
      </div>
    </div>
  )
}

export function LoadingScreen({ ready, onPlay, onEnter }: Props) {
  const { t } = useLang()
  const touch = useTouchControls()
  const [assets, setAssets] = useState({ completed: 0, failed: 0 })
  const [minimumShown, setMinimumShown] = useState(false)
  const [tipIndex, setTipIndex] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const [forced, setForced] = useState(false)
  const exitTimer = useRef<number>()
  const entered = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    preloadEntryAssets((completed, failed) => setAssets({ completed, failed }), controller.signal)
    const minimum = window.setTimeout(() => setMinimumShown(true), 900)
    const timeout = window.setTimeout(() => { setForced(true); controller.abort() }, 6500)
    return () => { controller.abort(); window.clearTimeout(minimum); window.clearTimeout(timeout); window.clearTimeout(exitTimer.current) }
  }, [])

  useEffect(() => {
    const tipInterval = window.setInterval(() => {
      setTipIndex((current) => (current + 1) % TIP_KEYS.length)
    }, 2600)
    return () => window.clearInterval(tipInterval)
  }, [])

  const loaded = assets.completed === ENTRY_ASSET_COUNT && ready
  const done = minimumShown && (loaded || forced)
  const progress = done ? 100 : Math.floor((assets.completed + Number(ready)) / (ENTRY_ASSET_COUNT + 1) * 100)
  const fallback = assets.failed > 0 || (forced && !loaded)
  const stage =
    progress < 30
      ? t('loading_terrain')
      : progress < 65
        ? t('loading_entities')
        : progress < 100
          ? t('loading_spawn')
          : t(fallback ? 'loading_fallback' : 'loading_done')

  const enter = () => {
    if (!done || entered.current) return
    entered.current = true
    onPlay()
    setLeaving(true)
    exitTimer.current = window.setTimeout(onEnter, 480)
  }

  return (
    <div
      className={`loading${leaving ? ' loading--leaving' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={t('loading_world')}
    >
      <div className="loading__panel">
        <h1 className="loading__logo">Alpaca World</h1>
        <p className="loading__sub">{t('loading_world')}</p>

        <p className="loading__stage" aria-live="polite">
          {stage}
        </p>

        <LoadingProgress progress={progress} label={t('loading_world')} />

        <p className="loading__tip">{t(touch && tipIndex === 0 ? 'touch_tip_game' : touch && tipIndex === 4 ? 'touch_tip_book' : TIP_KEYS[tipIndex])}</p>

        <div className="loading__action">
          <button className="mc-btn loading__play" onClick={enter} disabled={!done || leaving} style={{ visibility: done ? 'visible' : 'hidden' }}>
            {t(touch ? 'tap_to_play' : 'click_to_play')}
          </button>
        </div>
      </div>

      <p className="loading__meta">Portfolio Edition 1.0</p>
      <p className="loading__meta loading__meta--right">
        Not affiliated with Mojang
      </p>
    </div>
  )
}
