import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile, mkdir } from 'node:fs/promises'
const origin = process.env.ROOM_ORIGIN || 'http://127.0.0.1:5175'
const env = await readFile('.env.local', 'utf8')
const url = env.match(/^VITE_SUPABASE_URL=(.*)$/m)[1].trim().replace(/^['"]|['"]$/g,'')
const ref = new URL(url).hostname.split('.')[0]
let diary = { pages: Array.from({ length: 5 }, (_,i) => ({ id:`page-${i}`, title:`Test page ${i+1}`, body: i === 0 ? '<script>alert(1)</script>\n\nPlain text stays safe.' : `Writing ${i+1}\n\n${'A long diary paragraph. '.repeat(i === 1 ? 400 : 2)}` })) }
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
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}})
  await setup(page); await openDiary(page)
  await page.getByRole('heading',{name:'Test page 1',exact:true}).waitFor().catch(async error => { await page.screenshot({path:'/tmp/room-diary/failure.png'}); console.log(await page.locator('.room-diary').innerText()); throw error })
  assert.equal(await page.locator('.room-diary .room-inspect__text').count(),0)
  assert.match(await page.locator('.room-diary__writing').first().innerText(), /<script>/)
  assert.equal(await page.locator('.room-diary script').count(),0)
  assert.equal(await page.locator('.room-diary').getByRole('button',{name:'Previous page',exact:true}).isDisabled(),true)
  await page.locator('.room-diary').getByRole('button',{name:'Next page',exact:true}).click()
  await page.getByRole('heading',{name:'Test page 3',exact:true}).waitFor()
  await page.keyboard.press('ArrowRight')
  await page.getByRole('heading',{name:'Test page 5',exact:true}).waitFor()
  assert.equal(await page.locator('.room-diary').getByRole('button',{name:'Next page',exact:true}).isDisabled(),true)
  await page.keyboard.press('ArrowLeft')
  await page.getByRole('heading',{name:'Test page 3',exact:true}).waitFor()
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
    await phone.screenshot({path:`/tmp/room-diary/${viewport.width}.png`})
  }
  await phone.setViewportSize({width:390,height:844})
  await phone.locator('.room-diary').getByRole('button',{name:'Next page',exact:true}).click()
  await phone.getByRole('heading',{name:'Test page 2',exact:true}).waitFor()
  assert.ok(await phone.locator('.room-diary__writing').evaluate(n=>n.scrollHeight>n.clientHeight))
  await phone.locator('.room-diary__writing').evaluate(n=>n.scrollTop=n.scrollHeight)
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
