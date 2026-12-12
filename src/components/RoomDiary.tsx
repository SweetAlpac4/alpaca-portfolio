import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeftIcon, ChevronRightIcon, Cross2Icon } from '@radix-ui/react-icons'
import { fetchDiary } from '../data/diary'
import { useLang } from '../i18n'
import { paginateDiary, type DiaryLeaf } from './paginateDiary'
import './RoomObjectInspect.css'
import './RoomDiary.css'

type DiaryPhase = 'arriving' | 'opening' | 'reading' | 'closing' | 'departing'
const PHASE_MS = { arriving: 340, opening: 820, closing: 640, departing: 300 }

export function RoomDiary({ onClose }: { onClose: () => void }) {
  const { lang } = useLang()
  const id = lang === 'id'
  const dialog = useRef<HTMLDialogElement>(null)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [phase, setPhase] = useState<DiaryPhase>(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reading' : 'arriving')
  const closeRequested = useRef(false)
  const closeCallback = useRef(onClose)
  closeCallback.current = onClose
  const reading = phase === 'reading'
  const [index, setIndex] = useState(0)
  const [turnFrom, setTurnFrom] = useState<number | null>(null)
  const [single, setSingle] = useState(() => window.matchMedia('(max-width: 640px)').matches)
  const query = useQuery({ queryKey: ['room-diary'], queryFn: fetchDiary, staleTime: 0 })
  const [pages, setPages] = useState<DiaryLeaf[]>([])
  const measuring = useRef<HTMLDivElement>(null)
  const step = single ? 1 : 2
  const start = Math.floor(Math.min(index, Math.max(0, pages.length - 1)) / step) * step
  const previous = start > 0, next = start + step < pages.length
  const turning = reading && !reducedMotion && turnFrom !== null && turnFrom !== start
  const forward = turnFrom !== null && turnFrom < start
  const turningSide = !single && forward ? 1 : 0
  const restingSide = 1 - turningSide

  function turnPage(nextIndex: number) {
    if (!reading) return
    setTurnFrom(reducedMotion ? null : start)
    setIndex(nextIndex)
    // Keep keyboard navigation working when the clicked arrow becomes disabled.
    dialog.current?.focus({ preventScroll: true })
  }

  function dismiss() {
    if (closeRequested.current) return
    closeRequested.current = true
    setTurnFrom(null)
    if (reducedMotion) closeCallback.current()
    else if (reading) setPhase('closing')
  }
  useLayoutEffect(() => {
    const node = dialog.current
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    node?.showModal(); node?.focus({ preventScroll: true })
    return () => { node?.close(); opener?.focus({ preventScroll: true }) }
  }, [])
  useLayoutEffect(() => {
    const writing = measuring.current
    if (!writing || !query.data) return
    const entries = query.data.pages
    const update = () => setPages(paginateDiary(entries, writing))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(writing)
    document.fonts.addEventListener('loadingdone', update)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', update)
    }
  }, [query.data, single])
  useEffect(() => {
    const media = window.matchMedia('(max-width: 640px)')
    const update = () => {
      setTurnFrom(null)
      setSingle(media.matches)
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      setTurnFrom(null)
      setReducedMotion(media.matches)
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (reducedMotion) {
      if (closeRequested.current) closeCallback.current()
      else if (phase !== 'reading') setPhase('reading')
      return
    }
    if (phase === 'reading') return
    const timeout = window.setTimeout(() => {
      if (phase === 'arriving') setPhase('opening')
      else if (phase === 'opening') setPhase(closeRequested.current ? 'closing' : 'reading')
      else if (phase === 'closing') setPhase('departing')
      else closeCallback.current()
    }, PHASE_MS[phase])
    return () => window.clearTimeout(timeout)
  }, [phase, reducedMotion])

  function renderPage(spreadStart: number, offset: number, moving = false) {
    const pageIndex = spreadStart + offset
    const page = pages[pageIndex]
    return <article key={pageIndex} className="room-diary__page" data-side={offset === 1 ? 'right' : 'left'} aria-label={`${id ? 'Halaman' : 'Page'} ${pageIndex + 1}`}>
      <div className="room-diary__folio" aria-hidden="true">{page || offset === 0 ? `${id ? 'Halaman' : 'Page'} ${pageIndex + 1} ${id ? 'dari' : 'of'} ${Math.max(1, pages.length)}` : ''}</div>
      <div className="room-diary__writing">
        {page ? <>{page.title && <h2>{page.title}</h2>}<p>{page.body}</p></>
          : offset === 0 ? <div className="room-diary__notice">
            {query.isLoading ? <p role="status">{id ? 'Membuka diary…' : 'Opening diary…'}</p>
              : query.isError ? <><p role="alert">{id ? 'Diary belum bisa dimuat.' : 'The diary could not be loaded.'}</p><button disabled={moving || !reading} onClick={() => void query.refetch()}>{id ? 'Coba lagi' : 'Try again'}</button></>
              : <p>{id ? 'Halaman-halaman ini belum ditulis.' : 'These pages have not been written yet.'}</p>}
          </div> : null}
      </div>
    </article>
  }

  return <dialog ref={dialog} tabIndex={-1} className="room-inspect room-diary" data-object="diary" data-closing={phase === 'departing'} data-phase={phase}
    style={Object.fromEntries(Object.entries(PHASE_MS).map(([key,ms]) => [`--diary-${key}-ms`, `${ms}ms`])) as CSSProperties}
    aria-label="Diary" aria-busy={!reading}
    onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) dismiss() }}
    onCancel={e => { e.preventDefault(); e.stopPropagation(); dismiss() }}
    onKeyDown={e => {
      e.stopPropagation()
      if (e.key === 'ArrowRight' && next) { e.preventDefault(); turnPage(start + step) }
      if (e.key === 'ArrowLeft' && previous) { e.preventDefault(); turnPage(start - step) }
    }}>
    <div className="room-diary__stage" onClick={e => { if (e.target === e.currentTarget) dismiss() }}>
      <div className="room-diary__book">
        <button disabled={!reading} className="room-diary__close" aria-label={id ? 'Tutup diary' : 'Close diary'} onClick={dismiss}><Cross2Icon width={14} height={14} /></button>
        <div className="room-diary__binding">
          <div aria-hidden={!reading} className="room-diary__spread">
            {Array.from({ length: step }, (_, offset) => renderPage(start, offset))}
            <div className="room-diary__page room-diary__measure" aria-hidden="true">
              <div className="room-diary__folio" />
              <div className="room-diary__writing" ref={measuring}><h2 hidden /><p /></div>
            </div>
            {turning && <div key={start} className="room-diary__turn" data-direction={forward ? 'forward' : 'backward'} aria-hidden="true">
              {!single && <div className="room-diary__turn-under">{renderPage(turnFrom, restingSide, true)}</div>}
              <div className="room-diary__turn-sheet" onAnimationEnd={() => setTurnFrom(null)}>
                <div className="room-diary__turn-face">{renderPage(turnFrom, turningSide, true)}</div>
                {!single && <div className="room-diary__turn-face room-diary__turn-face--back">{renderPage(start, restingSide, true)}</div>}
              </div>
            </div>}
          </div>
        </div>
        <div className="room-diary__cover" aria-hidden="true">
          <div className="room-diary__cover-front"><span>DIARY</span></div>
          <div className="room-diary__cover-back">{!single && renderPage(start, 0, true)}</div>
        </div>
        <nav aria-hidden={!reading} className="room-diary__navigation" aria-label={id ? 'Navigasi halaman' : 'Page navigation'}>
          <button disabled={!reading || !previous} aria-label={id ? 'Halaman sebelumnya' : 'Previous page'} onClick={() => turnPage(start - step)}><ChevronLeftIcon width={24} height={24} /></button>
          <span className="sr-only" aria-live="polite">{pages.length ? `${start + 1}${step === 2 && start + 1 < pages.length ? `–${start + 2}` : ''} / ${pages.length}` : ' '}</span>
          <button disabled={!reading || !next} aria-label={id ? 'Halaman selanjutnya' : 'Next page'} onClick={() => turnPage(start + step)}><ChevronRightIcon width={24} height={24} /></button>
        </nav>
      </div>
    </div>
  </dialog>
}
