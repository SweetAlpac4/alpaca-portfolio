import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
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
import { GameWorld, MapButton, WorldTravel, type GameWorldId, type TravelEffect } from './components/GameWorlds'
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
import { DiscoveryRegistration } from './components/AlpacaProtocol'
import { canReadAfterword } from './lib/features'
import { PersonalRoom } from './components/PersonalRoom'

function fitBiome(content: HTMLElement, width: number, height: number) {
  const availableWidth = Math.min(1120, width * .92)
  const availableHeight = Math.max(1, height - 148)
  const measure = (scale: number) => {
    content.style.setProperty('--biome-width', `${Math.min(1120, Math.round(availableWidth / scale))}px`)
    return content.offsetHeight * scale
  }

  let scale = .96
  const initialHeight = measure(scale)
  if (initialHeight > availableHeight) {
    let low = scale * availableHeight / initialHeight
    let high = scale
    for (let step = 0; step < 6; step++) {
      const candidate = (low + high) / 2
      if (measure(candidate) <= availableHeight) low = candidate
      else high = candidate
    }
    scale = Math.min(low, availableHeight / (measure(low) / low))
  }
  content.style.setProperty('--biome-scale', String(scale))
}

export function Portfolio() {
  const { t, pick, lang } = useLang()
  const { data, isLoading } = useContent()
  const { start, setTrack } = useMusic()
  const { unlocked, announcement } = useAchievements()
  const { state: fishingState } = useFishing()
  const { state: netherState } = useNether()

  const content = data ?? fallbackContent
  const education = useMemo(() => content.experiences.filter(item => item.kind === 'education'), [content.experiences])
  const worldRef = useRef<HTMLDivElement>(null)
  const warmBiome = useRef<(biome: Element) => void>(() => {})
  const biomeSeam = useRef<{
    from: Element; to: Element; art: HTMLElement[]
  } | null>(null)
  const portfolioRef = useRef<HTMLDivElement>(null)
  const mapButton = useRef<HTMLButtonElement>(null)
  const restoreMapFocus = useRef(false)
  const toastTimer = useRef<number | null>(null)
  const lastActive = useRef(0)

  const [entered, setEntered] = useState(false)
  const [active, setActive] = useState(0)
  const progress = useRef(0)
  const xpFill = useRef<HTMLDivElement>(null)
  const debugPosition = useRef<HTMLSpanElement>(null)
  const [toast, setToast] = useState(false)
  const [debug, setDebug] = useState(false)
  const [discoveryOpen, setDiscoveryOpen] = useState(false)
  const [bookOpen, setBookOpen] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [gameWorld, setGameWorld] = useState<GameWorldId | null>(null)
  const [gameOpen, setGameOpen] = useState(false)
  const [travel, setTravel] = useState<{ destination: GameWorldId; effect: TravelEffect } | null>(null)
  const [viewport, setViewport] = useState({ w: 0, h: 0 })

  const discoveryEligible = canReadAfterword(unlocked)
  const launchDiscovery = discoveryEligible ? () => setDiscoveryOpen(true) : undefined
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

  useLayoutEffect(() => {
    const world = worldRef.current
    if (!world) return
    const biomes = [...world.children]
    const sections = new Map(biomes.map(biome => [biome, biome.querySelector<HTMLElement>('.biome__inner')]))
    const warm = new Set<Element>()
    const sizes = new WeakMap<HTMLElement, string>()
    const fit = (biome: Element) => {
      const section = sections.get(biome)
      if (!section) return
      const { clientWidth: width, clientHeight: height } = world
      const key = `${width}:${height}:${section.offsetWidth}:${section.offsetHeight}`
      if (sizes.get(section) === key) return
      fitBiome(section, width, height)
      sizes.set(section, `${width}:${height}:${section.offsetWidth}:${section.offsetHeight}`)
    }
    const resize = new ResizeObserver(() => warm.forEach(fit))
    const show = (biome: Element) => {
      if (warm.has(biome)) return
      warm.add(biome)
      biome.setAttribute('data-biome-warm', '')
      const section = sections.get(biome)
      if (section) resize.observe(section)
      fit(biome)
    }
    warmBiome.current = biome => {
      show(biome)
      const image = biome.querySelector<HTMLImageElement>('.biome__bg img')
      if (image?.loading === 'lazy') image.loading = 'eager'
    }
    biomes.slice(0, 2).forEach(show)
    resize.observe(world)

    // Prepare both sides of the seam before they enter the scrollport. The
    // browser can skip far layouts while their React and accessibility state stays live.
    let nearby: IntersectionObserver | undefined
    let margin = 0
    const observe = () => {
      const nextMargin = world.clientHeight
      if (nearby && margin === nextMargin) return
      margin = nextMargin
      nearby?.disconnect()
      nearby = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) warmBiome.current(target)
          else {
            warm.delete(target)
            target.removeAttribute('data-biome-warm')
            const section = sections.get(target)
            if (section) resize.unobserve(section)
          }
        }
      }, { root: world, rootMargin: `${margin}px 0px` })
      biomes.forEach(biome => nearby?.observe(biome))
    }
    const viewportResize = new ResizeObserver(observe)
    viewportResize.observe(world)
    observe()
    return () => {
      nearby?.disconnect()
      viewportResize.disconnect()
      resize.disconnect()
    }
  }, [])

  const goTo = useCallback((index: number) => {
    const el = worldRef.current
    if (!el) return
    const biome = el.children[index]
    if (biome) warmBiome.current(biome)
    el.scrollTo({ top: index * el.clientHeight, behavior: 'smooth' })
  }, [])

  const onScroll = useCallback(() => {
    const el = worldRef.current
    if (!el) return
    // Animate only the two backgrounds that currently share the viewport.
    const { scrollTop, clientHeight, scrollHeight } = el
    const position = Math.max(0, scrollTop / Math.max(1, clientHeight))
    const fromIndex = Math.floor(position)
    const between = position - fromIndex
    const strength = between > .001 && between < .999 ? Math.sin(Math.PI * between) : 0
    const from = strength ? el.children[fromIndex] : null
    const to = strength ? el.children[fromIndex + 1] : null
    if (biomeSeam.current?.from !== from || biomeSeam.current?.to !== to) {
      const previous = biomeSeam.current
      previous?.from.removeAttribute('data-biome-seam')
      previous?.to.removeAttribute('data-biome-seam')
      previous?.art.forEach(art => art.style.removeProperty('--biome-seam-strength'))
      biomeSeam.current = null
      if (from && to) {
        from.setAttribute('data-biome-seam', 'out')
        to.setAttribute('data-biome-seam', 'in')
        const art = [from, to].flatMap(section => [...section.querySelectorAll<HTMLElement>(':scope > :is(.biome__bg, .stars)')])
        biomeSeam.current = { from, to, art }
      }
    }
    const seamStrength = strength.toFixed(3)
    biomeSeam.current?.art.forEach(art => art.style.setProperty('--biome-seam-strength', seamStrength))

    const max = scrollHeight - clientHeight
    progress.current = max > 0 ? scrollTop / max : 0
    if (xpFill.current) xpFill.current.style.width = `${Math.round(Math.max(0, Math.min(1, progress.current)) * 100)}%`
    if (debugPosition.current) debugPosition.current.textContent = (progress.current * 64).toFixed(1)
    const index = Math.min(SECTIONS.length - 1, Math.round(position))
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
      if (target?.closest('.skill-projects[open]')) return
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
        <div className="world" ref={worldRef} onScroll={onScroll} onFocusCapture={event => {
          const biome = event.target.closest('.biome')
          if (biome) warmBiome.current(biome)
        }}>
          <Overworld profile={content.profile} onNavigate={goTo} />
          <Cave
            education={education}
            skills={content.skills}
            projects={content.projects}
          />
          <DeepDark
            projects={content.projects}
            achievements={content.achievements}
            active={entered && SECTIONS[active].id === 'deep-dark' && !bookOpen && !mapOpen && !gameWorld && !gameOpen && !travel}
          />
          <Nether experiences={content.experiences} />
          <TheEnd profile={content.profile} socials={content.socials} />
          <Credits
            name={pick(content.profile.name)}
            role={pick(content.profile.role)}
            credits={content.settings.credits}
            active={entered && !gameWorld && active === SECTIONS.length - 1}
            uncovered={!bookOpen && !mapOpen && !gameOpen && !travel && !discoveryOpen}
            onRespawn={() => goTo(0)}
          />
        </div>

        <LanguageToggle
          onOpenBook={openBook}
          found={unlocked.size}
          total={ACHIEVEMENTS.length}
          biome={current.id}
          showJukebox={entered && !gameWorld && !bookOpen && !mapOpen && !gameOpen && !travel && !discoveryOpen}
        />
        <MusicControls />
        <Hotbar active={active} fillRef={xpFill} onSelect={goTo} onDiscovery={launchDiscovery} />
        {entered && <MapButton buttonRef={mapButton} onClick={openMap} />}
        <AdvancementToast show={toast} title={`${t('entering')} ${t(current.labelKey)}`} biome={current.id} />
      </div>

      <div className={gameWorld ? 'game-world-toasts' : undefined}>
        <AchievementToast achievement={announcement} offset={toast && !gameWorld} />
      </div>
      {discoveryEligible && discoveryOpen && <DiscoveryRegistration onClose={() => setDiscoveryOpen(false)} />}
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
      {mapOpen && <PersonalRoom current={gameWorld} onClose={closeMap} onTravel={travelTo} />}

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
XYZ: 0.0 / `}<span ref={debugPosition}>{(progress.current * 64).toFixed(1)}</span>{` / 0.0
Section: ${active + 1}/${SECTIONS.length}
Artifacts: ${artifactsFound}/${ARTIFACTS.length}
Lang: ${lang.toUpperCase()}
Viewport: ${viewport.w} x ${viewport.h}
Fish: ${fishingState.stats.catches} caught / ${fishingState.chest.length} in chest
F3: debug screen on
E: advancement book
M: personal room`}
        </pre>
      )}
    </>
  )
}
