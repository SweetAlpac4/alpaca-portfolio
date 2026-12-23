import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { serve } from './serve.mjs'
import { ACHIEVEMENTS, STORAGE_KEY } from '../../src/lib/achievements.ts'

const [directory, output] = process.argv.slice(2)
assert(directory && output, 'Usage: node scripts/perf/regression.mjs BUILD_DIRECTORY SCREENSHOT_DIRECTORY')
await mkdir(output, { recursive: true })
const { server, url } = await serve(directory)
let browser

async function screenshot(page, name) {
  // Wait for visible artwork to decode without forcing distant images to load.
  await page.evaluate(async () => {
    const images = [...document.images].filter(image => {
      const rect = image.getBoundingClientRect()
      return rect.bottom > 0 && rect.top < innerHeight && image.currentSrc
    })
    await Promise.allSettled(images.map(image => image.decode()))
    await document.fonts.ready
  })
  await page.screenshot({ path: join(output, name + '.png'), animations: 'disabled' })
}

async function biome(page, index) {
  await page.keyboard.press(String(index + 1))
  await page.waitForFunction(index => {
    const world = document.querySelector('.world')
    return document.querySelectorAll('.hotbar__slot')[index].getAttribute('aria-current') === 'true'
      && Math.abs(world.scrollTop - index * world.clientHeight) < 1
  }, index)
}

async function verifyProtocol(browser) {
  const page = await browser.newPage({ locale: 'en-US', reducedMotion: 'reduce' })
  await page.clock.install({ time: new Date('2026-12-19T06:00:00Z') })
  await page.addInitScript(([key, ids]) => localStorage.setItem(key, JSON.stringify(ids)),
    [STORAGE_KEY, ACHIEVEMENTS.map(achievement => achievement.id)])
  await page.goto(url)
  await page.getByRole('button', { name: /^(Click|Tap) to Play$/i }).click()
  await page.locator('.loading').waitFor({ state: 'detached' })
  await biome(page, 5)
  await page.clock.fastForward(48_000)
  await page.locator('.credits__afterword').waitFor()
  const deep = page.locator('.hotbar__slot').nth(2)
  for (let press = 0; press < 3; press++) await deep.click()
  await page.locator('.protocol[open]').waitFor()
  await page.locator('.protocol__close').click()
  await page.close()
  console.log('Protocol: achievement gate, Credits afterword, and Discovery dialog passed')
}

try {
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: process.env.PERF_GPU === '1' ? ['--enable-gpu', '--use-angle=gl'] : ['--enable-unsafe-swiftshader'],
  })
  for (const [device, options] of [
    ['desktop', { viewport: { width: 1440, height: 900 } }],
    ['mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ]) {
    if (process.env.PERF_DEVICE && device !== process.env.PERF_DEVICE) continue
    const page = await browser.newPage({ ...options, locale: 'en-US', reducedMotion: 'reduce', timezoneId: 'Asia/Jakarta' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.clock.setFixedTime(new Date('2026-12-19T06:00:00Z'))
    await page.goto(url)
    await page.getByRole('button', { name: /^(Click|Tap) to Play$/i }).click()
    await page.locator('.loading').waitFor({ state: 'detached' })
    await page.mouse.move(0, 0)

    for (let index = 0; index < 6; index++) {
      await biome(page, index)
      if (index) await page.locator('.toast--show').waitFor({ state: 'hidden' })
      await screenshot(page, `${device}-biome-${index}`)
    }

    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.locator('.world').evaluate(world => {
      world.style.scrollSnapType = 'none'
      world.scrollTo({ top: world.clientHeight * 1.5, behavior: 'instant' })
    })
    await page.locator('#cave[data-biome-seam="out"]').waitFor()
    await page.locator('#deep-dark[data-biome-seam="in"]').waitFor()
    await page.locator('.toast--show').waitFor({ state: 'hidden' })
    await screenshot(page, `${device}-cave-seam`)
    await page.locator('.world').evaluate(world => { world.style.removeProperty('scroll-snap-type') })
    await page.emulateMedia({ reducedMotion: 'reduce' })

    await biome(page, 0)
    const card = page.locator('.player-card__toggle')
    await card.press('Enter')
    assert.equal(await card.getAttribute('aria-expanded'), 'true')
    await biome(page, 5)
    await biome(page, 0)
    assert.equal(await card.getAttribute('aria-expanded'), 'true')
    await card.press('Enter')
    await page.locator('.artifact--overworld').evaluate(button => button.click())
    await page.locator('.artifact--overworld').waitFor({ state: 'detached' })
    assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('portfolio-achievements-v1')).length >= 1))
    await page.keyboard.press('e')
    await page.locator('.book__close').click()
    await page.keyboard.press('F3')
    assert.match(await page.locator('.debug').textContent(), /Section: 1\/6/)
    await page.keyboard.press('F3')

    await page.keyboard.press('m')
    const room = page.locator('.personal-room[data-status="ready"]')
    await room.waitFor({ timeout: 30000 })
    await page.mouse.move(0, 0)
    await screenshot(page, `${device}-room-sunset`)
    const lighting = page.locator('.personal-room__lighting button')
    await lighting.click()
    assert.equal(await room.getAttribute('data-lighting'), 'night')
    await page.mouse.move(0, 0)
    await page.waitForTimeout(300)
    await screenshot(page, `${device}-room-night`)
    await lighting.click()

    if (device === 'desktop') {
      for (const object of ['diary', 'music', 'lavender', 'terrarium', 'ship']) {
        await page.locator(`.personal-room__hotspot[data-hotspot="${object}"]`).evaluate(button => button.click())
        const panel = page.locator('dialog[open]').last()
        await panel.waitFor()
        assert.equal(await page.locator('dialog[open]').count(), 2)
        await page.keyboard.press('Escape')
        await page.waitForFunction(() => document.querySelectorAll('dialog[open]').length === 1)
      }
    }

    assert.equal(await room.locator('canvas.personal-room__canvas').evaluate(canvas => canvas.getContext('webgl2').getError()), 0)
    const laptop = page.locator('.personal-room__laptop')
    // On narrow displays a neighboring touch hotspot can cover the laptop's center.
    if (device === 'mobile') await laptop.press('Enter')
    else await laptop.click()
    await page.locator('.personal-room[data-view="laptop"]').waitFor()
    await page.locator('.personal-room__wallpaper img').evaluate(image => image.decode())
    await page.mouse.move(0, 0)
    await screenshot(page, `${device}-laptop`)
    await page.getByRole('button', { name: 'Minigames', exact: true }).click()
    assert.equal(await page.locator('.room-games__game').count(), 6)
    if (device === 'desktop') {
      for (const [index, selector] of ['.fishing', '.cave-game', '.deep-game', '.deep-game', '.nether-game', '.end-flight'].entries()) {
        await page.locator('.room-games__game').nth(index).click()
        await page.locator('.game-world__play').click()
        await page.locator(`.personal-room__game ${selector}`).waitFor({ timeout: 15000 })
        await page.locator('.personal-room__game').getByRole('button', { name: 'Close', exact: true }).first().click()
        await page.locator('.room-games__game').first().waitFor()
        console.log(`desktop: game ${index + 1} launched and closed`)
      }
    }
    await page.locator('.personal-room__exit').click()
    await page.locator('.personal-room').waitFor({ state: 'detached' })
    assert.deepEqual(errors, [])
    console.log(`${device}: navigation, state preservation, achievements, room, and laptop passed`)
    await page.close()
  }
  if (!process.env.PERF_DEVICE || process.env.PERF_DEVICE === 'protocol') await verifyProtocol(browser)
} finally {
  await browser?.close()
  server.close()
}
