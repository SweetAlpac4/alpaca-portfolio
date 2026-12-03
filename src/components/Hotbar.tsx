import { useRef } from 'react'
import { SECTIONS } from '../data/sections'
import { useLang } from '../i18n'
import { BiomeIcon } from './BiomeIcon'

type Props = {
  active: number
  progress: number
  onSelect: (index: number) => void
  onDiscovery?: () => void
}

export function Hotbar({
  active,
  progress,
  onSelect,
  onDiscovery,
}: Props) {
  const { t } = useLang()
  const darkPresses = useRef<number[]>([])
  function select(index: number) {
    onSelect(index)
    if (!onDiscovery || SECTIONS[index].id !== 'deep-dark') {
      darkPresses.current = []
      return
    }
    const now = performance.now()
    darkPresses.current = darkPresses.current.filter(time => now - time <= 5000)
    darkPresses.current.push(now)
    if (darkPresses.current.length === 3) {
      darkPresses.current = []
      onDiscovery()
    }
  }

  const percent = Math.round(Math.max(0, Math.min(1, progress)) * 100)
  return (
    <>
      <div className="xp" aria-hidden="true">
        <div className="xp__fill" style={{ width: `${percent}%` }} />
      </div>
      <span className="xp__level" aria-hidden="true">
        {active + 1}
      </span>

      <nav className="hotbar" aria-label={t('menu')}>
        <div className="hotbar__frame">
          {SECTIONS.map((section, index) => (
            <button
              key={section.id}
              type="button"
              className={`hotbar__slot${index === active ? ' hotbar__slot--active' : ''}`}
              onClick={() => select(index)}
              aria-label={t(section.labelKey)}
              aria-current={index === active ? 'true' : undefined}
            >
              <BiomeIcon name={section.id} />
              <span className="hotbar__tip">{t(section.labelKey)}</span>
              <span className="hotbar__key">{index + 1}</span>
            </button>
          ))}

        </div>
      </nav>
    </>
  )
}
