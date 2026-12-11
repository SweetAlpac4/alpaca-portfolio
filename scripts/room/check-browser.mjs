import { chromium } from 'playwright'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
 const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
 await page.emulateMedia({ reducedMotion: 'reduce' })
 const errors = []
 page.on('pageerror', e => errors.push(e.message))
 await page.goto('http://127.0.0.1:5175')
 await page.waitForTimeout(2500)
 await page.getByRole('button', {name:'Click to Play', exact:true}).click()
 await page.getByRole('button', {name: "Nabil's room", exact:true}).click()
 await page.waitForTimeout(2500)

 await page.locator('.personal-room__laptop').click()
 await page.waitForTimeout(2500)
 await page.locator('.room-games__game').first().click()
 await page.locator('.game-world__play').click()
 console.log('Embedded game:', await page.locator('.personal-room__game .fishing').count())
 await page.screenshot({path:'/tmp/room-check.png'})
 console.log('Errors:',errors)
} finally { await browser.close() }
