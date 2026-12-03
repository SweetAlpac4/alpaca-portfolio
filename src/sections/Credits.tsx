import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Localized } from '../data/types'
import { useLang } from '../i18n'
import { HiddenItem } from '../components/HiddenItem'
import { useAchievements } from '../components/AchievementProvider'
import { canReadAfterword } from '../lib/features'
import { DISCOVERY_HALL_QUERY_KEY, getDiscoveryHall, isLocalProtocol, KEY_PHRASE, type HallEntry } from '../lib/alpacaProtocol'

type Props = {
  name: string
  role: string
  credits: Localized
  active: boolean
  uncovered: boolean
  onRespawn: () => void
}

export function Credits({ name, role, credits, active, uncovered, onRespawn }: Props) {
  const { t } = useLang()
  const { data: entries = [] } = useQuery({
    queryKey: DISCOVERY_HALL_QUERY_KEY,
    queryFn: getDiscoveryHall,
  })
  const hall = isLocalProtocol && entries.length === 0
    ? [{ ticket: 1, display_name: 'Alpaca Explorer (Demo)' }]
    : entries

  return (
    <section
      id="credits"
      className={`biome biome--credits${active ? ' is-active' : ''}`}
    >
      <div className="stars" aria-hidden="true" />
      <HiddenItem section="credits" />

      <CreditsRoll key={active ? 'visit' : 'idle'} name={name} role={role} credits={credits} active={active} uncovered={uncovered} hall={hall} />

      <div className="credits__actions">
        <button className="mc-btn" onClick={onRespawn}>
          {t('back_to_top')}
        </button>
      </div>
    </section>
  )
}

function CreditsRoll({ name, role, credits, active, uncovered, hall }: Omit<Props, 'onRespawn'> & { hall: HallEntry[] }) {
  const { t, pick, lang } = useLang()
  const { unlocked } = useAchievements()
  const eligible = canReadAfterword(unlocked)
  const [showLetter, setShowLetter] = useState(false)
  const timeAtCredits = useRef(0)

  useEffect(() => {
    if (!eligible) {
      timeAtCredits.current = 0
      setShowLetter(false)
    }
    if (!active || !uncovered || !eligible || showLetter) return
    let started: number | undefined
    let timer: number | undefined
    function pause() {
      window.clearTimeout(timer)
      if (started !== undefined) timeAtCredits.current += performance.now() - started
      started = undefined
    }
    function sync() {
      pause()
      if (document.hidden) return
      started = performance.now()
      timer = window.setTimeout(() => setShowLetter(true), Math.max(0, 47_000 - timeAtCredits.current))
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      pause()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [active, eligible, showLetter, uncovered])

  return <>
    <div className="credits__viewport" hidden={showLetter && eligible}>
      <div className={`credits__track${eligible ? ' credits__track--last' : ''}`}>
        <p className="credits__kicker">{t('credits_heading')}</p>
        <h2 className="credits__name">{name}</h2>
        <p className="credits__role">{role}</p>

        <div className="credits__block">
          <p className="credits__label">{t('credits_built_with')}</p>
          <p className="credits__value">
            React · Vite · TypeScript{'\n'}Supabase · Monocraft
          </p>
        </div>

        <div className="credits__block">
          <p className="credits__label">{t('credits_music')}</p>
          <p className="credits__value">
            C418 — Minecraft{'\n'}C418 — Mice on Venus
          </p>
        </div>

        <div className="credits__block">
          <p className="credits__label">{t('credits_thanks')}</p>
          <p className="credits__value">{pick(credits)}</p>
        </div>

        <p className="credits__note">{t('credits_note')}</p>
        {hall.length > 0 && <div className="credits__discovery-thanks">
          <h2 className="credits__label">
            {lang === 'id' ? 'Terima kasih kepada para penemu' : 'Special thanks to the discoverers'}
          </h2>
          <ul className="protocol-hall">
            {hall.map(entry => <li key={entry.ticket}>{entry.display_name}</li>)}
          </ul>
        </div>}
      </div>
    </div>
    {eligible && showLetter && (
      <div className="credits__afterword" aria-live="polite">
        <article className="credits__letter">
          <h2>{t('afterword_open')}</h2>
          <p>{t('afterword_games')}</p>
          <p>{t('afterword_thanks')}</p>
          <p>{t('afterword_goodbye')}</p>
          <p className="credits__signature">— {name}</p>
          <p className="credits__protocol-line">
            {lang === 'id' ? 'Satu hal lagi. Kuncinya adalah' : 'One more thing. The key is'}{' '}
            <strong>“{KEY_PHRASE}”</strong>
          </p>
        </article>
      </div>
    )}
  </>
}
