import { requestFrame, cancelFrame } from '../lib/animationFrames'
import { useLayoutEffect, useRef, type ReactNode } from 'react'

/** Keep the game's full desktop layout inside the physical laptop display. */
export function LaptopViewport({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const outer = frame.current!, inner = content.current!
    let raf = 0
    const fit = () => {
      cancelFrame(raf)
      raf = requestFrame(() => {
        const ratio = outer.clientWidth / Math.max(1, outer.clientHeight)
        const width = Math.max(1000, 720 * ratio)
        const baseHeight = width / ratio
        inner.style.setProperty('--game-width', `${width}px`)
        inner.style.setProperty('--game-height', `${baseHeight}px`)
        const height = Math.max(baseHeight, inner.scrollHeight)
        const scale = Math.min(outer.clientWidth / width, outer.clientHeight / height)
        inner.style.transform = `scale(${scale})`
        inner.style.left = `${(outer.clientWidth - width * scale) / 2}px`
        inner.style.top = `${(outer.clientHeight - height * scale) / 2}px`
      })
    }
    const resize = new ResizeObserver(fit)
    resize.observe(outer)
    resize.observe(inner)
    const changes = new MutationObserver(fit)
    changes.observe(inner, {childList:true, subtree:true, characterData:true})
    fit()
    return () => { resize.disconnect(); changes.disconnect(); cancelFrame(raf) }
  }, [])
  return <div className="laptop-viewport" ref={frame}><div className="laptop-viewport__content" ref={content}>{children}</div></div>
}
