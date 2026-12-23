// Use fresh, signed-out browser contexts. Never submit forms or log request URLs.
import assert from 'node:assert/strict'
import { chromium, firefox } from 'playwright'
import { serve } from './serve.mjs'

const [target] = process.argv.slice(2)
assert(target, 'Usage: node scripts/perf/smoke.mjs BUILD_DIRECTORY_OR_HTTPS_URL')
const local = !target.startsWith('https://')
const { server, url } = local ? await serve(target) : { url: target }
// The project's Preview environment has no production secrets.
const unconfigured = !local && new URL(url).hostname.endsWith('.vercel.app') && process.env.PERF_PREVIEW_FALLBACK === '1'
const gecko = process.env.PERF_BROWSER === 'firefox'
const browser = gecko
  ? await firefox.launch({ executablePath: process.env.PLAYWRIGHT_FIREFOX_EXECUTABLE })
  : await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: process.env.PERF_GPU === '1' ? ['--enable-gpu', '--use-angle=gl'] : ['--enable-unsafe-swiftshader'] })

try {
  console.log('Browser', browser.version())
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      hasTouch: mobile, reducedMotion: 'reduce', locale: 'en-US',
      storageState: process.env.PERF_STORAGE_STATE,
    })
    page.setDefaultTimeout(20000)
    const errors = []
    const statuses = { jukebox: [], supabase: [], audio: [] }
    const workers = new Set()
    page.on('worker', worker => workers.add(new URL(worker.url()).pathname.split('/').pop().split('-')[0]))
    page.on('pageerror', error => errors.push(error.name))
    page.on('console', msg => {
      if (unconfigured && msg.location().url === url + '/api/jukebox' && msg.text().includes('404')) return
      if (msg.type() === 'error' || msg.text().includes('GL_INVALID')) errors.push(msg.type())
    })
    page.on('response', response => {
      const { hostname, pathname } = new URL(response.url())
      if (pathname === '/api/jukebox') statuses.jukebox.push(response.status())
      if (hostname.endsWith('.supabase.co')) statuses.supabase.push(response.status())
      if (pathname.startsWith('/audio/')) statuses.audio.push(response.status())
      if (unconfigured && pathname === '/api/jukebox' && response.status() === 404) return
      if (response.status() >= 400) errors.push([response.request().resourceType(), response.status()])
    })
    try {
      const response = await page.goto(url, { waitUntil: 'domcontentloaded' })
      assert.equal(response.status(), 200)
      await page.getByRole('button', { name: /^(Click|Tap) to Play$/i }).click()
      await page.locator('.loading').waitFor({ state: 'detached' })
      const lang = page.locator('.lang__btn')
      await lang.last().click()
      assert.equal(await lang.last().getAttribute('aria-pressed'), 'true')
      await lang.first().click()
      for (const i of [1, 2, 3, 4, 5, 0]) {
        await page.keyboard.press(String(i + 1))
        await page.waitForFunction(i => {
          const el = document.querySelector('.world')
          return document.querySelectorAll('.hotbar__slot')[i].matches('[aria-current=true]')
            && Math.abs(el.scrollTop - el.clientHeight * i) < 1
        }, i)
      }
      await page.keyboard.press('m')
      await page.locator('.room-hop-loader__poster').evaluate(image => image.decode())
      await page.locator('.room-hop-loader__canvas-host[data-ready=true]').waitFor()
      await page.locator('.personal-room[data-status=ready], .personal-room[data-status=unavailable]').waitFor()
      const ready = await page.locator('.personal-room').getAttribute('data-status') === 'ready'
      console.log('Room', ready ? 'ready' : 'fallback', [...workers])
      if (!gecko) assert(ready)
      if (ready && !mobile) {
        await page.waitForTimeout(650)
        await page.locator('.personal-room__lighting button').click()
        await page.waitForTimeout(650)
        assert.equal(await page.locator('.personal-room__canvas').evaluate(c => c.getContext('webgl2').getError()), 0)
        for (const name of ['diary', 'terrarium', 'lavender', 'ship', 'music']) {
          await page.locator('[data-hotspot="' + name + '"]').evaluate(button => button.click())
          await page.waitForFunction(() => document.querySelectorAll('dialog[open]').length === 2)
          if (name === 'music' && !gecko) {
            await page.getByRole('button', { name: 'Play this song', exact: true }).click()
            await page.waitForFunction(() => document.querySelector('.personal-room audio').currentTime > .1)
            await page.getByRole('button', { name: 'Pause playback' }).click()
          }
          await page.keyboard.press('Escape')
          await page.waitForFunction(() => document.querySelectorAll('dialog[open]').length === 1)
        }
      }
      await page.locator('.personal-room__laptop').press('Enter')
      await page.getByRole('button', { name: 'Minigames', exact: true }).click()
      const games = page.locator('.room-games__game')
      assert.equal(await games.count(), 6)
      for (const [index, selector] of ['.fishing', '.cave-game', '.deep-game', '.deep-game', '.nether-game', '.end-flight'].entries()) {
        await games.nth(index).click()
        await page.locator('.game-world__play').click()
        const game = page.locator('.personal-room__game')
        await game.locator(selector).waitFor()
        await game.getByRole('button', { name: 'Close', exact: true }).first().click()
        await games.first().waitFor()
        if (mobile) break
      }
      await page.locator('.personal-room__exit').click()
      await page.locator('.personal-room').waitFor({ state: 'detached' })
      if (!local && !mobile) {
        await page.goto(new URL('/admin', page.url()).href)
        await page.locator('#admin-password, .login-card h1').first().waitFor()
        const login = await page.locator('#admin-password').count()
        if (unconfigured) await page.getByText('Supabase not configured').waitFor()
        else {
          assert.equal(login, 1)
          assert(statuses.supabase.some(code => code === 200))
        }
        console.log('Admin', login ? 'sign-in required' : 'unconfigured')
      }
      assert(statuses.jukebox.length > 0)
      if (unconfigured) assert(statuses.jukebox.every(status => status === 404))
      assert.equal(errors.length, 0)
    } finally {
      console.log(mobile ? 'mobile' : 'desktop', statuses, 'errors', errors)
      await page.close()
    }
  }
} finally {
  await browser.close()
  server?.close()
}
