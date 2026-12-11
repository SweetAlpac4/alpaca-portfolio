import { chromium } from 'playwright'
const browser = await chromium.launch()
try {
 const page = await browser.newPage({viewport:{width:600,height:500}})
 const errors=[]
 page.on('pageerror', e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:5175/scripts/room/loader-preview.html')
 await page.waitForSelector('.room-llama', {state:'attached'})
 for (const [label,time] of [['low',0],['hop',864],['high',3900]]) {
  await page.evaluate(time=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=time}),time)
  await page.screenshot({path:`/tmp/loader-${label}.png`})
 }
 console.log('Loader browser errors:', errors)
} finally { await browser.close() }
