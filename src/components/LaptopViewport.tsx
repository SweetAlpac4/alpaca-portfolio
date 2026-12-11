import { useLayoutEffect, useRef, type ReactNode } from 'react'

/** Keep the game's full desktop layout inside the physical laptop display. */
export function LaptopViewport({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const outer = frame.current!, inner = content.current!
    let raf = 0
    const fit = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const height = Math.max(720, inner.scrollHeight)
        const scale = Math.min(outer.clientWidth / 1000, outer.clientHeight / height)
        inner.style.transform = `scale(${scale})`
        inner.style.left = `${(outer.clientWidth - 1000 * scale) / 2}px`
        inner.style.top = `${(outer.clientHeight - height * scale) / 2}px`
      })
    }
    const resize = new ResizeObserver(fit)
    resize.observe(outer)
    resize.observe(inner)
    const changes = new MutationObserver(fit)
    changes.observe(inner, {childList:true, subtree:true, characterData:true})
    fit()
    return () => { resize.disconnect(); changes.disconnect(); cancelAnimationFrame(raf) }
  }, [])
  return <div className="laptop-viewport" ref={frame}><div className="laptop-viewport__content" ref={content}>{children}</div></div>
}
