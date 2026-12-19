import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createReadStream } from 'node:fs'
import { mkdir, readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { cpus } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { performance } from 'node:perf_hooks'
import { chromium } from 'playwright'

const [directory, output, repetitions = '3'] = process.argv.slice(2)
assert(directory && output && /^[1-9]\d*$/.test(repetitions),
  'Usage: node scripts/perf/benchmark.mjs BUILD_DIRECTORY OUTPUT_DIRECTORY [RUNS]')
const root = resolve(directory)
await mkdir(output, { recursive: true })
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2',
  '.png': 'image/png', '.avif': 'image/avif', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.json': 'application/json',
}

const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname
  if (path === '/api/jukebox') {
    response.writeHead(200, { 'Content-Type': 'application/json' }).end('{"state":"idle"}')
    return
  }
  let file = resolve(root, '.' + decodeURIComponent(path))
  if (file === root) file = join(root, 'index.html')
  try {
    if (!file.startsWith(root + sep)) throw Error('Invalid path')
    const size = (await stat(file)).size
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '')
    const start = range ? Number(range[1]) : 0
    const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    const headers = {
      'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
      'Content-Length': end - start + 1,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=3600',
    }
    if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`
    response.writeHead(range ? 206 : 200, headers)
    createReadStream(file, { start, end }).on('error', () => response.destroy()).pipe(response)
  } catch {
    response.writeHead(404).end()
  }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const url = `http://127.0.0.1:${server.address().port}`
const viewport = { width: 1440, height: 900 }
const deviceScaleFactor = Number(process.env.PERF_DPR ?? 1)
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const round = n => Math.round(n * 100) / 100
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

async function processSample(session) {
  const { processInfo } = await session.send('SystemInfo.getProcessInfo')
  // CDP can omit out-of-process audio and network utilities. Include Chromium's
  // whole process tree for RAM and use CDP's cumulative seconds for CPU.
  const browser = processInfo.find(process => process.type === 'browser')
  const children = new Map()
  for (const line of execFileSync('ps', ['-eo', 'pid=,ppid='], { encoding: 'utf8' }).trim().split('\n')) {
    const [pid, parent] = line.trim().split(/\s+/).map(Number)
    if (!children.has(parent)) children.set(parent, [])
    children.get(parent).push(pid)
  }
  const pids = [browser.id]
  for (const pid of pids) pids.push(...(children.get(pid) ?? []))
  const memory = await Promise.all(pids.map(async pid => {
    const stat = await readFile(`/proc/${pid}/smaps_rollup`, 'utf8').catch(() => '')
    return Number(/^Pss:\s+(\d+)/m.exec(stat)?.[1] ?? 0)
  }))
  return {
    cpu: processInfo.reduce((sum, process) => sum + process.cpuTime, 0),
    gpuCpu: processInfo.filter(process => process.type === 'GPU').reduce((sum, process) => sum + process.cpuTime, 0),
    pssMiB: memory[0] ? round(memory.reduce((total, pss) => total + pss, 0) / 1024) : null,
  }
}

async function sample(page, client, session, action) {
  const before = await processSample(session)
  const start = performance.now()
  const animation = page.evaluate(() => {
    const frames = []
    const tasks = []
    const observer = new PerformanceObserver(list => tasks.push(...list.getEntries().map(entry => entry.duration)))
    observer.observe({ type: 'longtask' })
    return new Promise(resolve => {
      let previous
      const tick = now => {
        previous ??= now
        if (frames.length || now !== previous) frames.push(now - previous)
        previous = now
        if (document.timeline.currentTime < finish) requestAnimationFrame(tick)
        else {
          observer.disconnect()
          resolve({ frames, tasks })
        }
      }
      const finish = document.timeline.currentTime + 2400
      requestAnimationFrame(tick)
    })
  })
  await action?.()
  const { frames, tasks } = await animation
  const wallSeconds = (performance.now() - start) / 1000
  const after = await processSample(session)
  const { usedSize } = await client.send('Runtime.getHeapUsage')
  const { nodes, jsEventListeners } = await client.send('Memory.getDOMCounters')
  const dom = await page.evaluate(() => document.getElementsByTagName('*').length)
  const sorted = [...frames].sort((a, b) => a - b)
  return {
    pssMiB: after.pssMiB,
    heapMiB: round(usedSize / 1024 ** 2),
    domElements: dom, nodes, jsEventListeners,
    fps: round(1000 * frames.length / frames.reduce((sum, ms) => sum + ms, 0)),
    p95FrameMs: round(sorted[Math.ceil(sorted.length * .95) - 1]),
    longTasks: tasks.length,
    longTaskMs: round(tasks.reduce((sum, ms) => sum + ms, 0)),
    cpuPercentOfOneCore: round((after.cpu - before.cpu) * 100 / wallSeconds),
    gpuProcessCpuPercentOfOneCore: round((after.gpuCpu - before.gpuCpu) * 100 / wallSeconds),
  }
}

async function enter(page) {
  await page.goto(url)
  await page.getByRole('button', { name: 'Click to Play', exact: true }).click()
  await page.locator('.loading').waitFor({ state: 'detached' })
  await page.evaluate(() => document.fonts.ready)
}

async function move(page, index) {
  await page.keyboard.press(String(index + 1))
  await page.locator('.hotbar__slot').nth(index).locator('xpath=self::*[@aria-current="true"]').waitFor()
  await page.waitForFunction(index => {
    const world = document.querySelector('.world')
    return Math.abs(world.scrollTop - index * world.clientHeight) < 1
  }, index)
}

async function assets(page) {
  return page.evaluate(() => {
    const resources = performance.getEntriesByType('resource')
    const sum = entries => entries.reduce((bytes, entry) => bytes + entry.transferSize, 0)
    return {
      requests: resources.length,
      transferKiB: sum(resources) / 1024,
      scriptTransferKiB: sum(resources.filter(entry => new URL(entry.name).pathname.endsWith('.js'))) / 1024,
      imageTransferKiB: sum(resources.filter(entry => /\.(avif|webp|png|jpg)$/.test(new URL(entry.name).pathname))) / 1024,
    }
  })
}

async function run(index) {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport, deviceScaleFactor, locale: 'en-US', timezoneId: 'Asia/Jakarta' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const session = await browser.newBrowserCDPSession()
    const target = await page.context().newCDPSession(page)
    const renderer = (await session.send('SystemInfo.getInfo')).gpu.auxAttributes.glRenderer
    await enter(page)
    const startAssets = await assets(page)
    const home = await sample(page, target, session)
    const scroll = await sample(page, target, session, async () => {
      for (const biome of [1, 2, 3, 4, 5]) await move(page, biome)
    })
    const tourAssets = await assets(page)
    await move(page, 0)
    await page.keyboard.press('m')
    await page.locator('.personal-room[data-status="ready"]').waitFor({ timeout: 30000 })
    const room = await sample(page, target, session)
    await page.locator('.personal-room__laptop').click()
    await page.locator('.personal-room[data-view="laptop"]').waitFor()
    await page.getByRole('button', { name: 'Minigames', exact: true }).click()
    await page.locator('.room-games__game').first().click()
    await page.locator('.game-world__play').click()
    await page.locator('.personal-room__game .fishing').waitFor()
    const fishing = await sample(page, target, session)
    await page.locator('.personal-room__exit').click()
    await page.locator('.personal-room').waitFor({ state: 'detached' })
    const afterRoom = await sample(page, target, session)
    assert.deepEqual(errors, [])
    const result = { home, scroll, room, fishing, afterRoom, startAssets, tourAssets }
    console.log(JSON.stringify({ run: index, chromium: browser.version(), renderer, viewport, deviceScaleFactor, cpu: cpus()[0].model, ...result }))
    return result
  } finally {
    await browser.close()
  }
}

try {
  const runs = []
  for (let index = 1; index <= Number(repetitions); index++) {
    if (index > 1) await pause(500)
    runs.push(await run(index))
  }
  const summary = Object.fromEntries(Object.entries(runs[0]).map(([scenario, metrics]) => [
    scenario,
    Object.fromEntries(Object.entries(metrics).map(([metric, value]) => [
      metric, value === null ? null : round(median(runs.map(run => run[scenario][metric]))),
    ])),
  ]))
  const { writeFile } = await import('node:fs/promises')
  await writeFile(join(output, 'benchmark.json'), JSON.stringify({ summary, runs }, null, 2) + '\n')
} finally {
  server.close()
}
