import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { fallbackContent } from './data/fallback'
import { useContent } from './data/api'
import { SECTIONS } from './data/sections'
import { useLang } from './i18n'
import { useMusic, MusicControls } from './components/MusicPlayer'
import { LoadingScreen } from './components/LoadingScreen'
import { LanguageToggle } from './components/LanguageToggle'
import { Hotbar } from './components/Hotbar'
import { AdvancementToast } from './components/AdvancementToast'
import { AchievementBook } from './components/AchievementBook'
import { AchievementToast } from './components/AchievementToast'
import { useAchievements } from './components/AchievementProvider'
import { FishingGame } from './components/FishingGame'
import { useFishing } from './components/FishingProvider'
import { useNether } from './components/NetherProvider'
import { GameMap, GameWorld, MapButton, WorldTravel, type GameWorldId, type TravelEffect } from './components/GameWorlds'
import { NetherGame } from './components/NetherGame'
import { EndFlightGame } from './components/EndFlightGame'
import { DeepDarkGame } from './components/DeepDarkGame'
import { CaveGame } from './components/CaveGame'
import { GameMilestones } from './components/GameMilestones'
import { ARTIFACTS, ACHIEVEMENTS } from './lib/achievements'
import { Overworld } from './sections/Overworld'
import { Cave } from './sections/Cave'
import { DeepDark } from './sections/DeepDark'
import { Nether } from './sections/Nether'
import { TheEnd } from './sections/TheEnd'
import { Credits } from './sections/Credits'

export function Portfolio() {
  const { t, pick, lang } = useLang()
  const { data, isLoading } = useContent()
  const { start, setTrack } = useMusic()
  const { unlocked, announcement } = useAchievements()
  const { state: fishingState } = useFishing()
  const { state: netherState } = useNether()

  const content = data ?? fallbackContent
  const worldRef = useRef<HTMLDivElement>(null)
  const portfolioRef = useRef<HTMLDivElement>(null)
  const mapButton = useRef<HTMLButtonElement>(null)
  const restoreMapFocus = useRef(false)
  const toastTimer = useRef<number | null>(null)
  const lastActive = useRef(0)

  const [entered, setEntered] = useState(false)
  const [active, setActive] = useState(0)
  const [progress, setProgress] = useState(0)
  const [toast, setToast] = useState(false)
  const [debug, setDebug] = useState(false)
  const [bookOpen, setBookOpen] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [gameWorld, setGameWorld] = useState<GameWorldId | null>(null)
  const [gameOpen, setGameOpen] = useState(false)
  const [travel, setTravel] = useState<{ destination: GameWorldId; effect: TravelEffect } | null>(null)
  const [viewport, setViewport] = useState({ w: 0, h: 0 })

  const artifactsFound = ARTIFACTS.filter((achievement) =>
    unlocked.has(achievement.id),
  ).length
  const closeBook = useCallback(() => setBookOpen(false), [])
  const closeMap = useCallback(() => setMapOpen(false), [])
  const openMap = useCallback(() => setMapOpen(true), [])
  const openBook = useCallback(() => setBookOpen(true), [])
  const closeGame = useCallback(() => setGameOpen(false), [])

  const travelTo = useCallback((id: GameWorldId) => {
    setGameOpen(false)
    setMapOpen(false)
    if (id !== gameWorld) {
      const effect = id === 'nether' || id === 'flight'
        ? id
        : !gameWorld && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'sky' : null
      if (effect) {
        setTravel({ destination: id, effect })
        return
      }
    }
    setGameWorld(id)
  }, [gameWorld])

  const leaveWorld = useCallback(() => {
    restoreMapFocus.current = true
    setGameOpen(false)
    setGameWorld(null)
  }, [])

  useLayoutEffect(() => {
    if (portfolioRef.current) portfolioRef.current.inert = Boolean(gameWorld || travel)
    if (!gameWorld && !travel && restoreMapFocus.current) {
      restoreMapFocus.current = false
      mapButton.current?.focus({ preventScroll: true })
    }
  }, [gameWorld, travel])

  useEffect(() => {
    for (const source of ['/img/worlds/sky.webp', '/img/worlds/cloud.webp']) {
      const image = new Image()
      image.src = source
    }
  }, [])

  const goTo = useCallback((index: number) => {
    const el = worldRef.current
    if (!el) return
    el.scrollTo({ top: index * el.clientHeight, behavior: 'smooth' })
  }, [])

  const onScroll = useCallback(() => {
    const el = worldRef.current
    if (!el) return
    const max = el.scrollHeight - el.clientHeight
    setProgress(max > 0 ? el.scrollTop / max : 0)
    const index = Math.max(
      0,
      Math.min(SECTIONS.length - 1, Math.round(el.scrollTop / el.clientHeight)),
    )
    setActive(index)
  }, [])

  const handleEnter = useCallback(() => {
    setEntered(true)
    worldRef.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  const startPortfolio = useCallback(() => {
    void start()
  }, [start])

  useEffect(() => {
    if (!entered) return
    if (active === lastActive.current) return
    lastActive.current = active
    setToast(true)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(false), 2800)
  }, [active, entered])

  useEffect(() => {
    if (!entered) return
    const useEndTrack = gameWorld ? gameWorld === 'nether' || gameWorld === 'flight' : active >= 3
    setTrack(useEndTrack ? 'end' : 'overworld')
  }, [active, entered, gameWorld, setTrack])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
      if (target?.isContentEditable) return
      if (!entered || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
      if (travel) return
      if (document.querySelector('[data-entering-fishing="true"], [data-entering-mine="true"], [data-entering-passage="true"], [data-entering-furnace="true"], [data-entering-nether="true"], [data-entering-flight="true"]')) return
      if (gameOpen) return

      const key = event.key.toLowerCase()
      if (mapOpen) {
        if (key === 'm') { event.preventDefault(); closeMap() }
        return
      }
      if (bookOpen) {
        if (key === 'e') { event.preventDefault(); closeBook() }
        return
      }

      if (key === 'm') { event.preventDefault(); openMap(); return }
      if (key === 'e') { event.preventDefault(); openBook(); return }
      if (gameWorld) {
        if (event.key === 'Escape') { event.preventDefault(); leaveWorld() }
        return
      }
      if (event.key === 'F3') {
        event.preventDefault()
        setDebug(current => !current)
        return
      }

      if (!event.defaultPrevented && !event.shiftKey) {
        const forward = event.key === 'ArrowDown' || event.key === 'ArrowRight'
        const backward = event.key === 'ArrowUp' || event.key === 'ArrowLeft'
        if (forward || backward) {
          event.preventDefault()
          goTo(Math.max(0, Math.min(SECTIONS.length - 1, active + (forward ? 1 : -1))))
          return
        }
      }

      const number = Number(event.key)
      if (number >= 1 && number <= SECTIONS.length) goTo(number - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, bookOpen, closeBook, closeMap, entered, gameOpen, gameWorld, goTo, leaveWorld, mapOpen, openBook, openMap, travel])

  useEffect(() => {
    const update = () => setViewport({ w: window.innerWidth, h: window.innerHeight })
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  useEffect(() => {
    const title = pick(content.settings.seo_title) || 'Portfolio'
    document.title = title
    const description = document.querySelector('meta[name="description"]')
    if (description) {
      description.setAttribute('content', pick(content.settings.seo_description))
    }
  }, [content, pick, lang])

  useEffect(() => {
    const el = worldRef.current
    if (!el) return
    el.scrollTo({ top: 0 })
  }, [])

  const current = SECTIONS[active]

  return (
    <>
      <GameMilestones />
      {!entered && (
        <LoadingScreen
          ready={!isLoading}
          onPlay={startPortfolio}
          onEnter={handleEnter}
        />
      )}

      {travel && <WorldTravel effect={travel.effect} ready={gameWorld === travel.destination} onCovered={() => setGameWorld(travel.destination)} onFinish={() => setTravel(null)} />}

      <div ref={portfolioRef}>
        <div className="world" ref={worldRef} onScroll={onScroll}>
          <Overworld profile={content.profile} onNavigate={goTo} />
          <Cave
            education={content.experiences.filter(item => item.kind === 'education')}
            skills={content.skills}
          />
          <DeepDark projects={content.projects} achievements={content.achievements} />
          <Nether experiences={content.experiences} />
          <TheEnd profile={content.profile} socials={content.socials} />
          <Credits
            name={pick(content.profile.name)}
            role={pick(content.profile.role)}
            credits={content.settings.credits}
            active={!gameWorld && active === SECTIONS.length - 1}
            onRespawn={() => goTo(0)}
          />
        </div>

        <LanguageToggle onOpenBook={openBook} found={unlocked.size} total={ACHIEVEMENTS.length} />
        <MusicControls />
        <Hotbar active={active} progress={progress} onSelect={goTo} />
        {entered && <MapButton buttonRef={mapButton} onClick={openMap} />}
        <AdvancementToast show={toast} title={`${t('entering')} ${t(current.labelKey)}`} biome={current.id} />
      </div>

      <div className={gameWorld ? 'game-world-toasts' : undefined}>
        <AchievementToast achievement={announcement} offset={toast && !gameWorld} />
      </div>
      <AchievementBook open={bookOpen} onClose={closeBook} />

      {gameWorld && (
        <GameWorld
          key={gameWorld}
          id={gameWorld}
          covered={gameOpen || bookOpen || Boolean(travel)}
          mapOpen={mapOpen}
          hasWardenRod={fishingState.rods.includes('warden')}
          soulFlame={netherState.soulFlame}
          dragonReturns={unlocked.has('end_dragon_scale')}
          onMap={openMap}
          onBook={openBook}
          onLeave={leaveWorld}
          onPlay={() => setGameOpen(true)}
        />
      )}
      {mapOpen && <GameMap current={gameWorld} onClose={closeMap} onTravel={travelTo} />}

      {gameOpen && gameWorld === 'fishing' && <FishingGame onClose={closeGame} onGoToNether={() => travelTo('nether')} />}
      {gameOpen && gameWorld === 'cave' && <CaveGame onClose={closeGame} />}
      {gameOpen && (gameWorld === 'silent-steps' || gameWorld === 'furnace') && (
        <DeepDarkGame entry={gameWorld} onClose={closeGame} onTravel={travelTo} />
      )}
      {gameOpen && gameWorld === 'nether' && <NetherGame onClose={closeGame} onGoToFishing={() => travelTo('fishing')} />}
      {gameOpen && gameWorld === 'flight' && <EndFlightGame onClose={closeGame} onHome={() => travelTo('fishing')} />}

      {debug && !gameWorld && (
        <pre className="debug">
          {`Portfolio v1.0
Biome: ${t(current.labelKey)}
XYZ: 0.0 / ${(progress * 64).toFixed(1)} / 0.0
Section: ${active + 1}/${SECTIONS.length}
Artifacts: ${artifactsFound}/${ARTIFACTS.length}
Lang: ${lang.toUpperCase()}
Viewport: ${viewport.w} x ${viewport.h}
Fish: ${fishingState.stats.catches} caught / ${fishingState.chest.length} in chest
F3: debug screen on
E: advancement book
M: world map`}
        </pre>
      )}
    </>
  )
}
