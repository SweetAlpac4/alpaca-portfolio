import { chromium } from 'playwright'
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader']})
try {
 const page = await browser.newPage({viewport:{width:600,height:500}})
 const errors=[]
 page.on('pageerror', e=>errors.push(e.stack || e.message))
 await page.route('**/*alpacaLoader.worker*', async route => { await new Promise(resolve => setTimeout(resolve, 1000)); await route.continue() })
 await page.goto('http://127.0.0.1:5175/scripts/room/loader-preview.html')
 await page.waitForSelector('.room-hop-loader__poster')
 await page.locator('.room-hop-loader__poster').evaluate(img => img.decode())
 console.log('Initial poster visible:', await page.locator('.room-hop-loader__poster').isVisible())
 await page.locator('.room-hop-loader__canvas-host[data-ready="true"]').waitFor()
 for (const [label] of [['low',0],['hop',864],['high',3900]]) {
  await page.waitForTimeout(label === 'low' ? 150 : 870)
  await page.screenshot({path:`/tmp/loader-${label}.png`})
 }
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.locator('.room-hop-loader__canvas-host[data-ready="true"]').waitFor()
 console.log('Renderer:', await page.locator('.room-hop-loader__canvas-host').getAttribute('data-renderer'))
 console.log('Canvas size:', await page.locator('canvas').evaluate(c=>[c.width,c.height]))
 console.log('Loader browser errors:', errors)
 if(errors.length) throw new Error(errors.join('; '))
} finally { await browser.close() }
