const ENTRY_IMAGES = ['/img/worlds/sky.webp', '/img/worlds/cloud.webp', '/textures/grass.png', '/textures/dirt.png']
export const ENTRY_ASSET_COUNT = ENTRY_IMAGES.length + 2

export function preloadEntryAssets(onProgress: (completed: number, failed: number) => void, signal: AbortSignal) {
  let completed = 0, failed = 0
  const track = (work: (done: (ok: boolean) => void) => () => void) => {
    let settled = false
    let cleanup = () => {}
    const done = (ok: boolean) => {
      if (settled) return
      settled = true
      cleanup()
      signal.removeEventListener('abort', abort)
      if (!signal.aborted) onProgress(++completed, failed += Number(!ok))
    }
    const abort = () => done(false)
    signal.addEventListener('abort', abort, { once: true })
    cleanup = work(done)
    if (settled) cleanup()
    if (signal.aborted) abort()
  }
  for (const src of ENTRY_IMAGES) track(done => {
    const image = new Image()
    image.onload = () => { void image.decode().then(() => done(true), () => done(false)) }
    image.onerror = () => done(false)
    image.src = src
    return () => {
      image.onload = null
      image.onerror = null
      if (signal.aborted) image.removeAttribute('src')
    }
  })
  for (const font of ['400 16px Monocraft', '700 16px Monocraft']) track(done => {
    void document.fonts.load(font).then(faces => done(faces.length > 0), () => done(false))
    return () => {}
  })
}
