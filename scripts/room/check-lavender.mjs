import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const origin = process.env.ROOM_ORIGIN || 'http://127.0.0.1:5175'
const objectId = process.env.ROOM_OBJECT || 'lavender'
const stories = {
  ship: { en: /original part/, fallback: /I just do/, id: /papannya diganti/ },
  lavender: { en: /elementary school/, fallback: /sincere love/, id: /Waktu SD/ },
  terrarium: { en: /little worlds/, fallback: /make a terrarium/, id: /penebangan liar/ },
  tea: { en: /since high school/, fallback: /Less Sugar/, id: /sejak SMA/ },
}
assert.ok(objectId in stories)
const story = stories[objectId]
const output = process.env.ROOM_SCREENSHOTS || `/tmp/room-${objectId}`
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--enable-unsafe-swiftshader'] })
const errors = []
try {
  if (process.env.ROOM_CHECK !== 'mobile') {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.on('pageerror', error => errors.push(error.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(origin)
  await page.getByRole('button', { name: 'Click to Play', exact: true }).click()
  await page.getByRole('button', { name: "Nabil's room", exact: true }).click()
  await page.locator('.personal-room[data-status="ready"]').waitFor({ timeout: 30000 })
  const hotspot = page.locator(`[data-hotspot="${objectId}"]`)
  const inspect = page.locator(`.room-inspect[data-object="${objectId}"]`)
  async function tapLavender() {
    const box = await hotspot.boundingBox()
    assert.ok(box)
    if (page.viewportSize().width < 600) await page.touchscreen.tap(box.x + box.width/2, box.y + box.height/2)
    else await page.mouse.click(box.x + box.width/2, box.y + box.height/2)
    await inspect.waitFor()
  }
  await page.screenshot({ path: `${output}/room-desktop.png` })
  // The model is picked through the canvas. Dragging from the same spot must orbit.
  const box = await hotspot.boundingBox()
  await page.mouse.move(box.x+box.width/2, box.y+box.height/2)
  await page.mouse.down()
  await page.mouse.move(box.x+box.width/2+60, box.y+box.height/2, { steps: 8 })
  await page.mouse.up()
  assert.equal(await inspect.count(), 0, 'Dragging an object must not inspect it')
  await tapLavender()
  assert.match(await page.locator('#room-inspect-story').innerText(), story.en)
  assert.equal(await inspect.getByRole('button').count(), 0, 'Inspection has no visible buttons')
  assert.equal(await inspect.evaluate(node => getComputedStyle(node, '::backdrop').backgroundColor), 'rgba(0, 0, 0, 0)', 'Backdrop stays bright')
  await page.screenshot({ path: `${output}/inspect-desktop.png` })
  await page.keyboard.press('Escape')
  assert.equal(await inspect.count(), 0)
  assert.equal(await hotspot.evaluate(node => node === document.activeElement), true, 'Return focus to the object')
  assert.equal(await page.locator('.personal-room[open]').count(), 1, 'Escape closes only the inspection')
  await page.keyboard.press('Enter')
  await inspect.waitFor()
  await page.mouse.click(20,20)
  assert.equal(await inspect.count(), 0, 'Clicking anywhere dismisses the inspection')
  assert.equal(await page.locator('.personal-room[open]').count(), 1, 'Dismissal must not click through to the room')

  // Normal rotation and live reduced-motion changes, with no playback controls.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await tapLavender()
  const first = await page.locator('.room-inspect__model canvas').screenshot()
  await page.waitForTimeout(400)
  assert.notDeepEqual(await page.locator('.room-inspect__model canvas').screenshot(), first, 'Model rotates slowly')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const still = await page.locator('.room-inspect__model canvas').screenshot()
  await page.waitForTimeout(300)
  assert.deepEqual(await page.locator('.room-inspect__model canvas').screenshot(), still, 'Reduced motion stops rotation')
  await page.locator('.room-inspect__model canvas').click()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await tapLavender()
  await page.mouse.click(20,20)
  assert.equal(await inspect.getAttribute('data-closing'), 'true', 'Dismissal animates before unmounting')
  await inspect.waitFor({ state: 'detached' })
  assert.equal(await page.locator('.personal-room[open]').count(), 1)
  await page.emulateMedia({ reducedMotion: 'reduce' })

  await page.locator('.personal-room__lighting button').click()
  await page.screenshot({ path: `${output}/room-night.png` })
  await tapLavender()
  await page.screenshot({ path: `${output}/inspect-night.png` })
  // A lost preview context keeps both the story and click-to-dismiss usable.
  await page.locator('.room-inspect__model canvas').evaluate(canvas => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await page.locator('.room-inspect__unavailable').waitFor()
  assert.match(await page.locator('#room-inspect-story').innerText(), story.fallback)
  await page.locator('#room-inspect-story').click()
  await tapLavender()
  assert.equal(await page.locator('.room-inspect__unavailable').count(), 0, 'Reopening creates a fresh preview')
  await page.mouse.click(1420,30)
  assert.equal(await page.locator('.personal-room[open]').count(), 1, 'Clicking over the room exit only dismisses the inspection')

  await page.locator('.personal-room__laptop').click()
  await page.locator('.personal-room[data-view="laptop"]').waitFor()
  await page.locator('.personal-room__wallpaper img').evaluate(image => image.decode())
  await page.screenshot({ path: `${output}/laptop-desktop.png` })
  await page.getByRole('button', {name:'Minigames',exact:true}).click()
  assert.equal(await page.locator('.room-games__game').count(), 6)
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.personal-room__shortcut').count(), 1)
  await page.keyboard.press('Escape')
  await page.locator('.personal-room[data-view="room"]').waitFor()
  await page.locator('.personal-room__plush').click()
  console.log('Desktop checks passed')
  await page.close()
  }

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  phone.on('pageerror', error => errors.push(error.message))
  await phone.addInitScript(() => localStorage.setItem('portfolio-lang', 'id'))
  await phone.emulateMedia({ reducedMotion: 'reduce' })
  await phone.goto(origin)
  await phone.getByRole('button', { name: 'Ketuk untuk main', exact: true }).click()
  await phone.getByRole('button', { name: "Nabil's room", exact: true }).click()
  await phone.locator('.personal-room[data-status="ready"]').waitFor({ timeout: 30000 })
  await phone.screenshot({ path: `${output}/room-mobile.png` })
  for (const viewport of [{width:390,height:844}, {width:320,height:568}, {width:844,height:390}]) {
    await phone.setViewportSize(viewport)
    const object = phone.locator(`[data-hotspot="${objectId}"]`)
    await phone.waitForTimeout(150)
    const bounds = await object.boundingBox()
    await phone.touchscreen.tap(bounds.x+bounds.width/2, bounds.y+bounds.height/2)
    await phone.locator(`.room-inspect[data-object="${objectId}"]`).waitFor()
    assert.match(await phone.locator('#room-inspect-story').innerText(), story.id)
    const layout = await phone.locator('.room-inspect').evaluate(node => ({ width: node.clientWidth, content: node.scrollWidth }))
    assert.ok(layout.content <= layout.width, 'No horizontal overflow')
    await phone.screenshot({ path: `${output}/inspect-${viewport.width}x${viewport.height}.png` })
    await phone.touchscreen.tap(12,12)
    assert.equal(await phone.locator('.personal-room[open]').count(),1)
    if (objectId === 'tea') {
      for (const nearby of ['terrarium','lavender']) {
        const target = await phone.locator(`[data-hotspot="${nearby}"]`).boundingBox()
        await phone.touchscreen.tap(target.x+target.width/2,target.y+target.height/2)
        await phone.locator(`.room-inspect[data-object="${nearby}"]`).waitFor()
        await phone.touchscreen.tap(12,12)
      }
    }
    console.log(`Touch checks passed at ${viewport.width}x${viewport.height}`)
  }
  assert.deepEqual(errors, [])
  console.log(`Requested room checks passed. Screenshots: ${output}`)
} finally {
  await browser.close()
}
