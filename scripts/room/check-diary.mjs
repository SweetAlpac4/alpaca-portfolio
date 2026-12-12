import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile, mkdir } from 'node:fs/promises'
const origin = process.env.ROOM_ORIGIN || 'http://127.0.0.1:5175'
const env = await readFile('.env.local', 'utf8')
const url = env.match(/^VITE_SUPABASE_URL=(.*)$/m)[1].trim().replace(/^['"]|['"]$/g,'')
const ref = new URL(url).hostname.split('.')[0]
let diary = { pages: Array.from({ length: 5 }, (_,i) => ({
  id: `page-${i}`,
  title: `Test page ${i+1}`,
  body: i === 0
    ? `<script>alert(1)</script>\n\nPlain text stays safe.\n\n${'A long diary paragraph. '.repeat(160)}\n\n${'🐱‍👤'.repeat(240)}\nEnd of the first entry.`
    : `Writing ${i+1}\n\nSecond paragraph.`,
})) }
let failSave = false, failRead = false
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args:['--enable-unsafe-swiftshader'] })
const errors=[]
await mkdir('/tmp/room-diary',{recursive:true})
async function setup(page) {
  page.setDefaultTimeout(30000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/rest/v1/**', async route => {
    if (!route.request().url().includes('/settings')) return route.fulfill({json:[]})
    if (route.request().method() === 'POST') {
      if (failSave) return route.fulfill({status:500,json:{message:'Simulated save failure'}})
      const data=route.request().postDataJSON()
      diary=data.value
      return route.fulfill({status:201,body:''})
    }
    if (failRead) return route.fulfill({status:500,json:{message:'Simulated read failure'}})
    return route.fulfill({json:route.request().url().includes('room_diary') ? [{value:diary}] : []})
  })
  await page.emulateMedia({reducedMotion:'reduce'})
}
async function openDiary(page) {
  await page.goto(origin)
  await page.getByRole('button',{name:/^(Click to Play|Tap to play)$/}).click()
  await page.getByRole('button',{name:"Nabil's room",exact:true}).click()
  await page.locator('.personal-room[data-status="ready"]').waitFor()
  const b=await page.locator('[data-hotspot="diary"]').boundingBox()
  await page.mouse.click(b.x+b.width/2,b.y+b.height/2)
  await page.locator('.room-diary').waitFor()
}
async function checkPagination(page) {
  const next = page.getByRole('dialog', { name: 'Diary' }).getByRole('button', { name: 'Next page', exact: true })
  const entries = []
  let folio = 0
  let total
  do {
    const leaves = await page.locator('.room-diary__spread article').evaluateAll(articles => articles.map(article => {
      const writing = article.querySelector('.room-diary__writing')
      return {
        counter: article.querySelector('.room-diary__folio').textContent,
        title: writing.querySelector('h2')?.textContent,
        body: writing.querySelector('p')?.textContent,
        fits: writing.scrollHeight <= writing.clientHeight,
        overflow: getComputedStyle(writing).overflowY,
      }
    }))
    for (const leaf of leaves) {
      if (!leaf.counter) continue
      total ??= Number(leaf.counter.split(' ').at(-1))
      assert.equal(leaf.counter, `Page ${++folio} of ${total}`)
      assert.equal(leaf.fits, true)
      assert.equal(leaf.overflow, 'clip')
      if (folio === 2) assert.equal(leaf.title, undefined)
      if (leaf.title) entries.push({ title: leaf.title, body: '' })
      entries.at(-1).body += leaf.body
    }
    if (await next.isDisabled()) break
    if (entries.length === 1 && folio <= 2) await next.click()
    else await page.keyboard.press('ArrowRight')
  } while (folio < total)
  assert.ok(total > diary.pages.length)
  assert.equal(folio, total)
  assert.deepEqual(entries, diary.pages.map(({ title, body }) => ({ title, body })))
  assert.equal(await next.isDisabled(), true)
  await page.keyboard.press('ArrowLeft')
  assert.equal(await next.isDisabled(), false)
}
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}})
  await setup(page); await openDiary(page)
  await page.getByRole('heading',{name:'Test page 1',exact:true}).waitFor().catch(async error => { await page.screenshot({path:'/tmp/room-diary/failure.png'}); console.log(await page.locator('.room-diary').innerText()); throw error })
  assert.equal(await page.locator('.room-diary .room-inspect__text').count(),0)
  assert.match(await page.locator('.room-diary__writing').first().innerText(), /<script>/)
  assert.equal(await page.locator('.room-diary script').count(),0)
  assert.equal(await page.locator('.room-diary').getByRole('button',{name:'Previous page',exact:true}).isDisabled(),true)
  assert.equal(await page.getByRole('heading',{name:'Test page 1',exact:true}).evaluate(n=>getComputedStyle(n).fontWeight),'700')
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await checkPagination(page)
  await page.screenshot({path:'/tmp/room-diary/desktop.png'})
  await page.keyboard.press('Escape')
  await page.locator('.room-diary').waitFor({state:'detached'})
  assert.equal(await page.locator('[data-hotspot="diary"]').evaluate(n=>n===document.activeElement),true)
  await page.close()
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  await setup(phone);await openDiary(phone)
  await phone.getByRole('heading',{name:'Test page 1',exact:true}).waitFor()
  for(const viewport of [{width:390,height:844},{width:320,height:568},{width:844,height:390}]) {
    await phone.setViewportSize(viewport)
    await phone.waitForTimeout(150)
    assert.ok(await phone.locator('.room-diary').evaluate(n=>n.scrollWidth<=n.clientWidth))
    assert.ok(await phone.locator('.room-diary__spread article .room-diary__writing').evaluateAll(pages=>pages.every(n=>n.scrollHeight<=n.clientHeight)))
    await phone.screenshot({path:`/tmp/room-diary/${viewport.width}.png`})
  }
  await phone.setViewportSize({width:390,height:844})
  await phone.waitForTimeout(150)
  await checkPagination(phone)
  await phone.getByRole('button',{name:'Close diary',exact:true}).click()
  await phone.locator('.room-diary').waitFor({state:'detached'})
  const savedDiary = diary
  diary = { pages: [] }
  await phone.locator('[data-hotspot="diary"]').focus()
  await phone.keyboard.press('Enter')
  await phone.getByText('These pages have not been written yet.',{exact:true}).waitFor()
  await phone.getByRole('button',{name:'Close diary',exact:true}).click()
  await phone.locator('.room-diary').waitFor({state:'detached'})
  diary = savedDiary
  await phone.close()
  const admin=await browser.newPage()
  await setup(admin)
  const user={id:'00000000-0000-0000-0000-000000000001',email:'diary-test@example.test',app_metadata:{portfolio_admin:true},user_metadata:{},aud:'authenticated',role:'authenticated'}
  await admin.addInitScript(({key,user})=>localStorage.setItem(key,JSON.stringify({access_token:'test-token',refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user})),{key:`sb-${ref}-auth-token`,user})
  await admin.route('**/auth/v1/**',route=>route.fulfill({json:user}))
  await admin.goto(`${origin}/admin`)
  await admin.getByRole('button',{name:'Diary',exact:true}).click()
  await admin.locator('#diary-title').fill('Edited diary page')
  failSave=true
  await admin.getByRole('button',{name:'Save & publish',exact:true}).click()
  await admin.locator('[role="alert"]').waitFor()
  assert.equal(await admin.locator('#diary-title').inputValue(),'Edited diary page')
  failSave=false
  await admin.getByRole('button',{name:'Save & publish',exact:true}).click()
  await admin.getByRole('status').waitFor()
  assert.equal(diary.pages[0].title,'Edited diary page')
  await admin.getByRole('button',{name:'Add page',exact:true}).click()
  await admin.locator('#diary-title').fill('Last page')
  await admin.locator('#diary-body').fill('My own words.\n\nSecond paragraph.')
  await admin.getByRole('button',{name:'Move earlier',exact:true}).click()
  await admin.getByRole('button',{name:'Save & publish',exact:true}).click()
  await admin.getByRole('status').waitFor()
  assert.equal(diary.pages[4].title,'Last page')
  await admin.screenshot({path:'/tmp/room-diary/admin.png'})
  await admin.close()
  assert.deepEqual(errors,[])
  console.log('Diary checks passed: desktop/mobile reading, page bounds, long text, plain-text safety, dismissal, mocked admin save failure/retry, create and reorder. No production data changed.')
} catch (error) {
  for (const context of browser.contexts()) for (const page of context.pages()) {
    await page.screenshot({path:'/tmp/room-diary/latest-failure.png'}).catch(()=>{})
  }
  throw error
} finally { await browser.close() }
