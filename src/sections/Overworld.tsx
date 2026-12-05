import { useEffect, useRef, useState } from 'react'
import type { Profile } from '../data/types'
import { DEFAULT_OVERWORLD_ROLES } from '../data/profileRoles'
import { useLang } from '../i18n'
import { AlpiJukebox } from '../components/AlpiJukebox'
import { BiomeBackground } from '../components/BiomeBackground'
import { BiomeIcon } from '../components/BiomeIcon'
import { HiddenItem } from '../components/HiddenItem'
import { isLocalProtocol, SIGNAL } from '../lib/alpacaProtocol'

type Props = {
  profile: Profile
  onNavigate: (index: number) => void
}

const SIGNAL_CHANCE = 0.004
const ENCHANTMENT_SYMBOLS = Array.from('ᔑʖᓵ↸ᒷ⎓⊣⍑╎⋮ꖌꖎᒲリᑑ∷ᓭ⚍⍊∴⨅')

function InteractiveRole({ roles }: { roles: string[] }) {
  const { t } = useLang()
  const [index, setIndex] = useState(0)
  const [cipher, setCipher] = useState('')
  const timer = useRef<number | null>(null)
  const sawLocalSignal = useRef(false)
  const [signalVisible, setSignalVisible] = useState(false)

  useEffect(() => () => {
    if (timer.current !== null) window.clearInterval(timer.current)
  }, [])

  function nextRole() {
    if (timer.current !== null) return

    const nextShowsSignal = !signalVisible && (
      isLocalProtocol ? !sawLocalSignal.current : Math.random() < SIGNAL_CHANCE
    )
    if (nextShowsSignal && isLocalProtocol) sawLocalSignal.current = true
    const nextIndex = nextShowsSignal ? index : (index + 1) % roles.length
    if (roles.length === 1 && !nextShowsSignal && !signalVisible) return

    const next = nextShowsSignal ? SIGNAL : roles[nextIndex]
    function showNext() {
      setIndex(nextIndex)
      setSignalVisible(nextShowsSignal)
      setCipher('')
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      showNext()
      return
    }

    const start = performance.now()
    const duration = 1400
    const update = () => {
      const progress = (performance.now() - start) / duration
      if (progress >= 1) {
        if (timer.current !== null) window.clearInterval(timer.current)
        timer.current = null
        showNext()
        return
      }

      const revealed = Math.floor(Math.max(0, (progress - 0.25) / 0.75) * next.length)
      setCipher(next.replace(/\S/g, (character, offset: number) => {
        if (offset < revealed) return character
        return ENCHANTMENT_SYMBOLS[Math.floor(Math.random() * ENCHANTMENT_SYMBOLS.length)]
      }))
    }

    timer.current = window.setInterval(update, 42)
    update()
  }

  return (
    <button
      type="button"
      className="hero__role"
      onClick={nextRole}
    >
      <span aria-hidden="true">{cipher || (signalVisible ? SIGNAL : roles[index])}</span>
      <span className="sr-only" aria-live="polite">{signalVisible ? SIGNAL : roles[index]}</span>
      <span className="sr-only"> · {t('next_role')}</span>
    </button>
  )
}

export function Overworld({ profile, onNavigate }: Props) {
  const { t, pick } = useLang()
  const [showPortfolio, setShowPortfolio] = useState(false)
  const roles = profile.overworldRoles ?? DEFAULT_OVERWORLD_ROLES
  const cvUrl = profile.resume_url?.trim() || '/cv.pdf'

  return (
    <section id="overworld" className="biome biome--overworld">
      <BiomeBackground name="overworld" eager />
      <div className="biome__scrim" />
      <HiddenItem section="overworld" />

      <div className="biome__inner">
        <div className="hero">
          <div>
            <p className="eyebrow">01 — {t('nav_overworld')}</p>
            <h1 className="hero__name">{pick(profile.name)}</h1>
            <InteractiveRole key={JSON.stringify(roles)} roles={roles} />
            <p className="hero__tagline">{pick(profile.tagline)}</p>
            <AlpiJukebox />
          </div>

          <aside className="player-card" aria-label={t('about_me')}>
            <button
              type="button"
              className="player-card__toggle"
              aria-label={t(showPortfolio ? 'about_me' : 'portfolio_preview')}
              aria-controls="player-card-portfolio"
              aria-expanded={showPortfolio}
              onClick={() => setShowPortfolio((visible) => !visible)}
            />
            <div className="player-card__faces" data-portfolio={showPortfolio}>
              <div className="player-card__front panel" aria-hidden={showPortfolio}>
                <div className="player-card__head">
                  <div className="avatar">
                    {profile.avatar_url ? (
                      <img src={profile.avatar_url} alt={pick(profile.name)} />
                    ) : (
                      <span className="avatar__fallback" aria-hidden="true">
                        ?
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="player-card__name">{pick(profile.name)}</p>
                    <p className="player-card__meta">{pick(profile.location)}</p>
                  </div>
                </div>

                <ul className="player-card__stats">
                  <li>
                    <span>Biome</span>
                    <span>{t('nav_overworld')}</span>
                  </li>
                  <li>
                    <span>Email</span>
                    <span>{profile.email}</span>
                  </li>
                </ul>

                <p className="player-card__bio">{pick(profile.bio)}</p>
              </div>

              <ul className="player-card__back panel" id="player-card-portfolio" aria-hidden={!showPortfolio}>
                <li>
                  <button
                    type="button"
                    className="player-card__destination"
                    tabIndex={showPortfolio ? undefined : -1}
                    onClick={() => onNavigate(2)}
                  >
                    <BiomeIcon name="deep-dark" />
                    <strong>{t('view_projects')}</strong>
                    <span aria-hidden="true">→</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="player-card__destination"
                    tabIndex={showPortfolio ? undefined : -1}
                    onClick={() => onNavigate(4)}
                  >
                    <BiomeIcon name="the-end" />
                    <strong>{t('contact_me')}</strong>
                    <span aria-hidden="true">→</span>
                  </button>
                </li>
                <li>
                  <a
                    className="player-card__destination"
                    tabIndex={showPortfolio ? undefined : -1}
                    href={cvUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <BiomeIcon name="credits" />
                    <strong>{t('open_cv')}</strong>
                    <span aria-hidden="true">↗</span>
                  </a>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>

      <div className="scroll-hint">{t('scroll_hint')}</div>
    </section>
  )
}
