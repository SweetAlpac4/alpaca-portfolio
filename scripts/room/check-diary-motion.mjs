import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
const origin=process.env.ROOM_ORIGIN || 'http://127.0.0.1:5175'
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader']})
await mkdir('/tmp/room-diary-motion',{recursive:true})
try {
  const viewports = process.env.ROOM_CHECK === 'desktop' ? [{width:1280,height:900}] : [{width:1280,height:900},{width:390,height:844}]
  for(const viewport of viewports) {
    const page=await browser.newPage({viewport})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/rest/v1/settings*', route => route.fulfill({json: route.request().url().includes('room_diary')
      ? [{value:{pages:[
        {id:'left',title:'A page in my diary',body:'This writing belongs to the turning page.\n\nIt must never appear on a separate strip behind the cover.'},
        {id:'right',title:'The next page',body:'The right page stays attached to the book.'},
        {id:'third',title:'Another spread',body:'This page is on the back of the turning sheet.'},
      ]}}] : []}))
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.goto(origin)
    await page.getByRole('button',{name:/^(Click to Play|Tap to play)$/}).click()
    await page.getByRole('button',{name:"Nabil's room",exact:true}).click()
    await page.locator('.personal-room[data-status="ready"]').waitFor({timeout:30000})
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.evaluate(() => {
      window.diaryPhases=[]
      new MutationObserver(() => {
        const node=document.querySelector('.room-diary')
        const phase=node?.getAttribute('data-phase') ?? 'removed'
        if(window.diaryPhases.at(-1)?.phase!==phase) window.diaryPhases.push({phase,time:performance.now(),opacity:node?getComputedStyle(node).opacity:null})
      }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-phase']})
    })
    const hotspot=page.locator('[data-hotspot="diary"]')
    await hotspot.focus();await page.keyboard.press('Enter')
    await page.locator('.room-diary[data-phase="reading"]').waitFor()
    const startPhases=await page.evaluate(()=>window.diaryPhases.map(p=>p.phase))
    assert.deepEqual(startPhases.filter(p=>p!=='removed'),['arriving','opening','reading'])
    const diary=page.getByRole('dialog',{name:'Diary'})
    const turn=diary.locator('.room-diary__turn')
    const sheet=turn.locator('.room-diary__turn-sheet')
    const desktop=viewport.width>640
    await diary.getByRole('button',{name:'Next page',exact:true}).click()
    await sheet.evaluate(node=>{
      const animation=node.getAnimations()[0]
      animation.pause()
      animation.currentTime=120
    })
    assert.equal(await turn.getAttribute('data-direction'),'forward')
    assert.equal(await turn.getAttribute('aria-hidden'),'true')
    assert.equal(await sheet.locator('article').first().getAttribute('aria-label'),desktop?'Page 2':'Page 1')
    assert.equal(await turn.locator('.room-diary__turn-face--back article').count(),desktop?1:0)
    assert.notEqual(await sheet.evaluate(node=>getComputedStyle(node).transform),'none')
    await diary.getByRole('heading',{name:desktop?'Another spread':'The next page',exact:true}).waitFor()
    await page.screenshot({path:`/tmp/room-diary-motion/turn-forward-${viewport.width}.png`})
    // Reverse while the first turn is still in progress.
    await page.keyboard.press('ArrowLeft')
    assert.equal(await turn.getAttribute('data-direction'),'backward')
    await turn.waitFor({state:'detached'})
    await diary.getByRole('heading',{name:'A page in my diary',exact:true}).waitFor()
    await page.locator('.room-diary__close').hover()
    assert.equal(await page.locator('.room-diary__close').evaluate(n=>getComputedStyle(n).backgroundColor),'rgba(0, 0, 0, 0)','Close control stays transparent on hover')
    assert.equal(await page.locator('.room-diary__close svg').getAttribute('width'),'14')
    await page.screenshot({path:`/tmp/room-diary-motion/close-hover-${viewport.width}.png`})
    await page.locator('.room-diary__close').click()
    // A second Escape must not skip the cover closing or cancel the departure timer.
    await page.keyboard.press('Escape')
    await page.locator('.room-diary').waitFor({state:'detached'})
    const phases=await page.evaluate(()=>window.diaryPhases)
    assert.deepEqual(phases.filter(p=>p.phase!=='removed').map(p=>p.phase),['arriving','opening','reading','closing','departing'])
    const closed=phases.find(p=>p.phase==='closing'),departed=phases.find(p=>p.phase==='departing')
    assert.equal(closed.opacity,'1','Book stays visible while the cover closes')
    assert.ok(departed.time-closed.time>=500,'Cover closes before departure')
    assert.equal(await hotspot.evaluate(n=>n===document.activeElement),true)
    // Dismiss during arrival queues closing after the cover opens.
    await page.keyboard.press('Enter'); await page.keyboard.press('Escape')
    await page.locator('.room-diary').waitFor({state:'detached'})
    // Reduced motion opens directly and dismisses without the staged wait.
    await page.emulateMedia({reducedMotion:'reduce'})
    await hotspot.focus();await page.keyboard.press('Enter')
    await page.locator('.room-diary[data-phase="reading"]').waitFor()
    assert.equal(await page.locator('.room-diary__cover').evaluate(n=>getComputedStyle(n).display),'none')
    await page.keyboard.press('ArrowRight')
    await diary.getByRole('heading',{name:desktop?'Another spread':'The next page',exact:true}).waitFor()
    assert.equal(await turn.count(),0)
    await page.keyboard.press('ArrowLeft')
    await page.screenshot({path:`/tmp/room-diary-motion/reading-${viewport.width}.png`})
    // Freeze CSS-only poses for visual review without changing the tested state machine.
    await page.emulateMedia({reducedMotion:'no-preference'})
    const poses = [['arriving',340], ...[.12,.30,.50,.72,.90,.99].map(t=>['opening',820*t]), ...[.2,.5,.8].map(t=>['closing',640*t])]
    for (const [pose,time] of poses) {
      await page.locator('.room-diary').evaluate((node, {pose,time}) => {
        node.dataset.phase=pose
        for(const animation of node.getAnimations({subtree:true})) { animation.pause(); animation.currentTime=time }
      },{pose,time})
      if (viewport.width > 640) {
        assert.equal(await page.locator('.room-diary__binding').evaluate(n=>getComputedStyle(n).clipPath),'inset(0px 0px 0px 50%)','No strip of the stationary left page can leak behind the moving cover')
        assert.equal(await page.locator('.room-diary__cover-back .room-diary__writing').innerText(), await page.locator('.room-diary__binding .room-diary__writing').first().innerText(),'The actual left-page text turns with the cover')
      }
      await page.screenshot({path:`/tmp/room-diary-motion/${pose}-${Math.round(time)}-${viewport.width}.png`})
    }
    await page.locator('.room-diary').evaluate(node=>node.dataset.phase='reading')
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.keyboard.press('Escape')
    await page.locator('.room-diary').waitFor({state:'detached'})
    assert.deepEqual(errors,[])
    console.log(`Diary motion passed at ${viewport.width}px: staged arrival/open/close/depart, forward and backward turns, early Escape, focus restore, reduced motion.`)
    await page.close()
  }
} finally { await browser.close() }
