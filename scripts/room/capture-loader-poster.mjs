import { chromium } from 'playwright'
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader']})
try {
 const page = await browser.newPage({viewport:{width:600,height:500},deviceScaleFactor:2,reducedMotion:'reduce'})
 await page.goto('http://127.0.0.1:5175/scripts/room/loader-preview.html')
 await page.waitForSelector('[data-renderer="worker"]')
 await page.waitForTimeout(300)
 await page.addStyleTag({content:'body{background:#fafbf7}'})
 await page.locator('.room-hop-loader__scene').screenshot({path:'src/assets/room/loader-poster.png'})
} finally { await browser.close() }
