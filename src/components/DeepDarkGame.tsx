import { useEffect, useRef, useState } from 'react'
import { useSilentSteps } from '../hooks/useSilentSteps'
import { useSculkCues } from '../hooks/useSculkCues'
import { useTouchControls } from '../hooks/useTouchControls'
import { useLang } from '../i18n'
import { ARTIFACTS } from '../lib/achievements'
import { adjacent, BEAT_LIMIT, BEAT_MS, furnacePuzzle, sensor, tiles, toggleRune, WIDTH } from '../lib/deepDark'
import { useAchievements } from './AchievementProvider'
import { useCave } from './CaveProvider'
import { useFishing } from './FishingProvider'
import { useNether } from './NetherProvider'
import { RodIcon } from './FishingIcons'
import { ROD_BY_ID } from '../lib/fishing'
import { useMusic } from './MusicPlayer'
import { AUDIO_FILES, fadeAudio } from '../lib/audio'
import '../styles/deepDark.css'

export function DeepDarkGame({ entry, onClose, onTravel }: {
  entry: 'silent-steps' | 'furnace'
  onClose: () => void
  onTravel: (destination: 'silent-steps' | 'furnace' | 'fishing') => void
}) {
  const { lang, t } = useLang()
  const touch = useTouchControls()
  const { muted, volume, suspend, resume } = useMusic()
  const ambience = useRef<HTMLAudioElement | null>(null)
  const ambienceLevel = useRef(0)
  ambienceLevel.current = muted ? 0 : Math.min(1, volume * 1.2)
  const say = (en: string, id: string) => lang === 'id' ? id : en
  const { state: fishing, claimShard, forgeRod } = useFishing()
  const { state: cave, spendVoidsteel } = useCave()
  const { state: nether, spendResonance } = useNether()
  const { unlocked } = useAchievements()
  const dialog = useRef<HTMLDialogElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)
  const board = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<'camp' | 'walk' | 'forge'>(entry === 'silent-steps' ? 'walk' : 'camp')
  // Capture the mode at the start of each attempt, before a first win changes progression.
  const [replay, setReplay] = useState(entry === 'silent-steps' ? fishing.shardFound : fishing.rods.includes('warden'))
  const [won, setWon] = useState(false)
  const finished = useRef(false)
  const { journey, step: move, restart } = useSilentSteps(stage === 'walk')
  const unlockCues = useSculkCues(journey, entry === 'silent-steps', muted, volume)
  const [failureReady, setFailureReady] = useState(false)
  const retryButton = useRef<HTMLButtonElement>(null)
  const [mask, setMask] = useState(0)
  const [moves, setMoves] = useState(0)
  const [failed, setFailed] = useState(false)
  const complete = fishing.rods.includes('warden')
  const artifacts = ARTIFACTS.filter(a => unlocked.has(a.id)).length
  const ready = !complete && fishing.shardFound && artifacts === ARTIFACTS.length && nether.soulFlame && nether.resonance > 0 && cave.ores.voidsteel > 0
  const caught = journey.outcome === 'caught' || journey.outcome === 'timeout'

  useEffect(() => {
    const el = dialog.current!
    el.closest('.personal-room__game') ? el.show() : el.showModal()
    return () => el.close()
  }, [])

  // Silent Steps trades the biome music for cave ambience while the board is open.
  useEffect(() => {
    if (entry !== 'silent-steps') return
    const el = new Audio(AUDIO_FILES.cave)
    el.loop = true
    el.preload = 'auto'
    el.volume = 0
    ambience.current = el
    const start = () => {
      if (!el.paused) return
      el.play()
        .then(() => fadeAudio(el, ambienceLevel.current, 900))
        .catch(() => { /* the next tap retries */ })
    }
    suspend()
    start()
    const retry = () => start()
    document.addEventListener('pointerdown', retry)
    return () => {
      document.removeEventListener('pointerdown', retry)
      if (ambience.current === el) ambience.current = null
      fadeAudio(el, 0, 350, () => {
        el.pause()
        el.currentTime = 0
      })
      resume()
    }
  }, [entry, suspend, resume])

  useEffect(() => {
    const el = ambience.current
    if (!el || el.paused) return
    fadeAudio(el, ambienceLevel.current, 200)
  }, [muted, volume])

  useEffect(() => {
    if (stage === 'walk' && !journey.started) board.current?.focus()
  }, [stage, journey.started])

  useEffect(() => {
    if (!caught) { setFailureReady(false); return }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const finish = () => setFailureReady(true)
    const timer = window.setTimeout(finish, media.matches ? 0 : 1800)
    const changed = () => { if (media.matches) finish() }
    media.addEventListener('change', changed)
    return () => { window.clearTimeout(timer); media.removeEventListener('change', changed) }
  }, [caught])

  useEffect(() => { if (failureReady) retryButton.current?.focus() }, [failureReady])

  function step(to: number) {
    if (stage !== 'walk' || finished.current) return
    unlockCues()
    const next = move(to)
    if (next.outcome === 'won') {
      finished.current = true
      if (!replay) claimShard()
      setWon(true)
      setStage('camp')
    }
  }

  function startWalk() {
    finished.current = false
    setReplay(fishing.shardFound)
    setWon(false)
    restart()
    setStage('walk')
  }

  function ignite() {
    if (!complete && !ready) return
    finished.current = false
    setReplay(complete)
    setWon(false)
    setMask(furnacePuzzle())
    setMoves(5)
    setFailed(false)
    setStage('forge')
  }

  function turn(cell: number) {
    if (stage !== 'forge' || finished.current || (!replay && !ready) || failed || moves < 1) return
    const next = toggleRune(mask, cell)
    setMask(next)
    setMoves(moves - 1)
    if (next === 511) {
      finished.current = true
      if (!replay) {
        forgeRod()
        spendVoidsteel()
        spendResonance()
      }
      setWon(true)
      setStage('camp')
    } else if (moves === 1) setFailed(true)
  }

  const requirements = [
    [fishing.shardFound, 'Echo Shard · Silent Steps'],
    [cave.ores.voidsteel > 0, say('Voidsteel · Cave row 7 (5%)', 'Voidsteel · Cave baris 7 (5%)')],
    [nether.resonance > 0, say('Potion of Resonance · Nether, after 8 brews', 'Ramuan Resonansi · Nether, setelah 8 racikan')],
    [artifacts === ARTIFACTS.length, say('Artifacts', 'Artefak') + ' · ' + artifacts + '/' + ARTIFACTS.length],
    [nether.soulFlame, say('Enable Soul Flame in Nether · 5 Perfect brews', 'Aktifkan Api Jiwa di Nether · 5 racikan Sempurna')],
  ] as const

  return <dialog ref={dialog} className="deep-game" aria-labelledby="deep-title" onCancel={e => { e.preventDefault(); onClose() }}
    onKeyDown={e => {
      if (stage !== 'walk') return
      const offset: Record<string, number> = { ArrowUp: -WIDTH, ArrowDown: WIDTH, ArrowLeft: -1, ArrowRight: 1 }
      if (e.key in offset) { e.preventDefault(); if (!e.repeat) step(journey.pos + offset[e.key]) }
    }}>
    <header><div><small>Deep Dark</small><h2 id="deep-title">{t(entry === 'silent-steps' ? 'map_silent_steps' : 'map_furnace')}</h2></div>
      <button onClick={onClose} aria-label={say('Close', 'Tutup')}>×</button></header>
    {replay && <p className="deep-practice">{say('Practice · No requirements, materials spent, or rewards.', 'Latihan · Tanpa syarat, tanpa memakai bahan, tanpa hadiah.')}</p>}
    {won && <p className="deep-success" role="status">{entry === 'silent-steps'
      ? say('Passage cleared. You made it back without waking the Warden.', 'Lorong berhasil dilewati. Kamu kembali tanpa membangunkan Warden.')
      : say('All nine runes are lit. Puzzle solved!', 'Kesembilan rune menyala. Puzzle berhasil diselesaikan!')}</p>}
    {stage === 'camp' && entry === 'silent-steps' && <section>
      {!replay && <><h3>{say('Echo Shard recovered', 'Echo Shard sudah ditemukan')}</h3>
        <p>{say('Take the shard to the Resonance Furnace to forge the Warden Rod.', 'Bawa Echo Shard ke Tungku Resonansi untuk menempa Warden Rod.')}</p></>}
      <button type="button" onClick={startWalk}>{say('Play again · Practice', 'Main lagi · Latihan')}</button>
      <button type="button" onClick={() => onTravel('furnace')}>{t('map_furnace')} ▸</button>
    </section>}
    {stage === 'camp' && entry === 'furnace' && <section>
      <h3 className="deep-rod"><RodIcon rod={ROD_BY_ID.warden} />Warden Rod</h3>
      {complete ? <>
        {!(won && replay) && <p>{say('Forged. Equip your rod at the Overworld lake. The fifth cast calls the Echo Fish until you land it.', 'Berhasil ditempa. Pakai pancingmu di danau Overworld. Mulai lemparan kelima, Ikan Gema terus menggigit sampai berhasil ditarik.')}</p>}
        <button type="button" onClick={ignite}>{say('Play again · Practice', 'Main lagi · Latihan')}</button>
        <button type="button" onClick={() => onTravel('fishing')}>{t('brew_go_overworld')} ▸</button>
      </> : <>
        <ul>{requirements.map(([ok, label]) => <li key={label} data-ready={ok}>{ok ? '✓' : '□'} {label}</li>)}</ul>
        {!fishing.shardFound && <button type="button" onClick={() => onTravel('silent-steps')}>{t('map_silent_steps')} ▸</button>}
        <button type="button" disabled={!ready} onClick={ignite}>{say('Light furnace with Soul Flame', 'Nyalakan tungku dengan Api Jiwa')}</button>
      </>}
    </section>}
    {stage === 'walk' && <section className="deep-walk" data-caught={caught}>
      <p>{say('Take ◆ and bring it back to ⚑.', 'Ambil ◆ lalu bawa kembali ke ⚑.')} {touch
        ? say('Swipe the board or tap the next tile to move one step.', 'Usap papan atau ketuk petak sebelah untuk melangkah.')
        : say('Use the arrow keys or click an adjacent tile.', 'Gunakan tombol panah atau klik petak sebelah.')} {say('Amber warns of a red pulse. Wool ▦ shelters you. Two hits wake the Warden.', 'Kuning menandai gelombang merah berikutnya. Wol ▦ melindungimu. Dua kali terkena, Warden bangun.')}</p>
      <div className="deep-meter">{!journey.started && say('First step starts the clock · ', 'Timer mulai saat kamu melangkah · ')}{journey.carrying && '◆ → ⚑ · '}{say('Alarm', 'Alarm')} {journey.strikes}/2 · {Math.max(0, Math.ceil((BEAT_LIMIT - journey.beat) * BEAT_MS / 1000))}s</div>
      <div className="deep-map" ref={board} tabIndex={-1} role="group" aria-label="Silent Steps"
        onTouchStart={event => {
          const finger = event.touches[0]
          swipe.current = event.touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null
          swiped.current = false
        }}
        onTouchCancel={() => { swipe.current = null }}
        onTouchEnd={event => {
          const from = swipe.current
          swipe.current = null
          if (!from || event.touches.length) return
          const dx = event.changedTouches[0].clientX - from.x
          const dy = event.changedTouches[0].clientY - from.y
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return
          swiped.current = true
          const offset = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * WIDTH
          step(journey.pos + offset)
        }}
        onClickCapture={event => {
          if (swiped.current && event.detail > 0) {
            event.stopPropagation()
            swiped.current = false
          }
        }}>{Array.from(tiles, (tile, i) => {
        const phase = sensor(i, journey.beat)
        const symbol = i === journey.pos ? '●' : tile === 'E' && !journey.carrying ? '◆' : tile === 'S' ? '⚑' : tile === 'w' ? '▦' : phase === 'warning' ? '!' : phase === 'pulse' ? '×' : ''
        return <button key={i} className={'deep-tile ' + phase} data-player={i === journey.pos} data-shard={tile === 'E' && !journey.carrying} data-wall={tile === '#'} disabled={caught || !adjacent(i, journey.pos) || tile === '#'} onClick={() => step(i)}
          aria-label={[(i % WIDTH) + 1, Math.floor(i / WIDTH) + 1, tile, phase].join(' ')}>{symbol}</button>
      })}</div>
      {caught && <div className="deep-failure" data-ready={failureReady}>
        <p role="status">{journey.outcome === 'caught'
          ? say('You made too much noise.', 'Kamu terlalu berisik.')
          : say('The passage fell silent. Time ran out.', 'Lorong kembali sunyi. Waktumu habis.')}</p>
        {journey.outcome === 'caught' && <span className="deep-heartbeat" aria-hidden="true" />}
        <button ref={retryButton} type="button" onClick={startWalk} disabled={!failureReady}>{say('Try again', 'Coba lagi')}</button>
      </div>}
    </section>}
    {stage === 'forge' && <section><p>{say('Light every rune in five moves. Each tap flips that rune and its four neighbors.', 'Nyalakan semua rune dalam lima langkah. Tiap ketukan membalik rune itu dan tetangga atas, bawah, kiri, kanan.')} {!replay && say('Ingredients are spent only when the rod is forged.', 'Bahan dipakai setelah pancing berhasil ditempa.')}</p>
      <div className="deep-meter">{say('Moves left', 'Sisa langkah')} · {moves}</div>
      <div className="deep-runes">{Array.from({ length: 9 }, (_, i) => <button key={i} aria-label={'Rune ' + (i + 1)} aria-pressed={!!(mask & 1 << i)} disabled={failed} onClick={() => turn(i)}>{mask & 1 << i ? '◆' : '◇'}</button>)}</div>
      {failed && <button onClick={ignite}>{replay ? say('Try again', 'Coba lagi') : say('Retry with the same ingredients', 'Ulangi dengan bahan yang sama')}</button>}
    </section>}
  </dialog>
}
