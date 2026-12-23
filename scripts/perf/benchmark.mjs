import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { cpus } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { chromium } from 'playwright'
import { serve } from './serve.mjs'

const [directory, output, repetitions = '3'] = process.argv.slice(2)
assert(directory && output && /^[1-9]\d*$/.test(repetitions),
  'Usage: node scripts/perf/benchmark.mjs BUILD_DIRECTORY OUTPUT_DIRECTORY [RUNS]')
await mkdir(output, { recursive: true })
const { server, url } = await serve(directory)
const viewport = { width: 1440, height: 900 }
const deviceScaleFactor = Number(process.env.PERF_DPR ?? 1)
const chromeArgs = process.env.PERF_GPU === '1'
  ? ['--enable-gpu', '--use-angle=gl']
  : ['--enable-unsafe-swiftshader']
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
    const kb = key => Number(new RegExp('^' + key + ':\\s+(\\d+)', 'm').exec(stat)?.[1] ?? 0)
    return { pss: kb('Pss'), rss: kb('Rss'), uss: kb('Private_Clean') + kb('Private_Dirty') }
  }))
  const totals = {}
  for (const [prefix, type] of [['', null], ['gpu', 'gpu'], ['renderer', 'renderer']]) {
    const group = type ? processInfo.filter(p => p.type.toLowerCase() === type)
      .map(p => memory[pids.indexOf(p.id)]).filter(Boolean) : memory
    for (const field of ['pss', 'rss', 'uss']) {
      const key = prefix ? prefix + field[0].toUpperCase() + field.slice(1) : field
      totals[key + 'MiB'] = group[0]?.pss ? round(group.reduce((sum, m) => sum + m[field], 0) / 1024) : null
    }
  }
  // An i915 client can have several file descriptors. Count each client once.
  const clients = new Map()
  for (const gpu of processInfo.filter(p => p.type === 'GPU')) {
    const path = '/proc/' + gpu.id + '/fdinfo'
    await Promise.all((await readdir(path).catch(() => [])).map(async fd => {
      const info = await readFile(join(path, fd), 'utf8').catch(() => '')
      const id = /^drm-client-id:\s+(\d+)/m.exec(info)?.[1]
      const ns = /^drm-engine-render:\s+(\d+)/m.exec(info)?.[1]
      if (id && ns) clients.set(id, Number(ns))
    }))
  }
  return { processInfo, totals, clients }
}

async function rendererTimes(client) {
  const { metrics } = await client.send('Performance.getMetrics')
  return Object.fromEntries(metrics.map(({ name, value }) => [name, value]))
}

async function sample(page, client, session, action) {
  const beforeRenderer = await rendererTimes(client)
  const before = await processSample(session)
  const start = performance.now()
  await page.evaluate(() => {
    const frames = []
    const tasks = []
    const capture = new PerformanceObserver(list => tasks.push(...list.getEntries().map(entry => entry.duration)))
    capture.observe({ type: 'longtask' })
    let previous
    let frame
    const tick = now => {
      if (previous !== undefined) frames.push(now - previous)
      previous = now
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    window.stopBenchmarkCapture = () => {
      cancelAnimationFrame(frame)
      tasks.push(...capture.takeRecords().map(entry => entry.duration))
      capture.disconnect()
      return { frames, tasks }
    }
  })
  await Promise.all([pause(2400), action?.()])
  const { frames, tasks } = await page.evaluate(() => window.stopBenchmarkCapture())
  const wallSeconds = (performance.now() - start) / 1000
  const afterRenderer = await rendererTimes(client)
  const rendererTime = name => round((afterRenderer[name] - beforeRenderer[name]) * 1000)
  const after = await processSample(session)
  const initialCPU = new Map(before.processInfo.map(process => [process.id, process.cpuTime]))
  // Discard helper processes that exit inside the window rather than subtract
  // their lifetime CPU from the remaining browser processes.
  const cpu = processes => processes.reduce((sum, process) => sum + Math.max(0, process.cpuTime - (initialCPU.get(process.id) ?? 0)), 0)
  const { usedSize } = await client.send('Runtime.getHeapUsage')
  const { nodes, jsEventListeners } = await client.send('Memory.getDOMCounters')
  const dom = await page.evaluate(() => document.getElementsByTagName('*').length)
  const sorted = [...frames].sort((a, b) => a - b)
  return {
    ...after.totals,
    gpuRenderPercent: before.clients.size && after.clients.size ? round([...after.clients].reduce(
      (sum, [id, ns]) => sum + Math.max(0, ns - (before.clients.get(id) ?? 0)), 0) / 1e7 / wallSeconds) : null,
    durationMs: round(wallSeconds * 1000),
    p99FrameMs: round(sorted[Math.ceil(sorted.length * .99) - 1]),
    missed60Hz: frames.reduce((sum, ms) => sum + Math.max(0, Math.round(ms * .06) - 1), 0),
    blockingMs: tasks.reduce((sum, ms) => sum + Math.max(0, ms - 50), 0),
    heapMiB: round(usedSize / 1024 ** 2),
    domElements: dom, nodes, jsEventListeners,
    fps: round(1000 * frames.length / frames.reduce((sum, ms) => sum + ms, 0)),
    p95FrameMs: round(sorted[Math.ceil(sorted.length * .95) - 1]),
    longTasks: tasks.length,
    longTaskMs: round(tasks.reduce((sum, ms) => sum + ms, 0)),
    scriptMs: rendererTime('ScriptDuration'),
    layoutMs: rendererTime('LayoutDuration'),
    recalcStyleMs: rendererTime('RecalcStyleDuration'),
    rendererTaskMs: rendererTime('TaskDuration'),
    cpuPercentOfOneCore: round(cpu(after.processInfo) * 100 / wallSeconds),
    gpuProcessCpuPercentOfOneCore: round(cpu(after.processInfo.filter(process => process.type === 'GPU')) * 100 / wallSeconds),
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

async function playFishing(page) {
  await page.locator('.personal-room__laptop').click()
  await page.locator('.personal-room[data-view="laptop"]').waitFor()
  await page.getByRole('button', { name: 'Minigames', exact: true }).click()
  await page.locator('.room-games__game').first().click()
  await page.locator('.game-world__play').click()
  await page.locator('.personal-room__game .fishing').waitFor()
}

function trackResources() {
  const timers = new Set()
  for (const kind of ['Timeout', 'Interval']) {
    const schedule = window['set' + kind]
    const clear = window['clear' + kind]
    window['set' + kind] = (fn, ms, ...args) => {
      if (typeof fn !== 'function') return schedule(fn, ms, ...args)
      const id = schedule(() => {
        if (kind === 'Timeout') timers.delete(id)
        fn.apply(window, args)
      }, ms)
      timers.add(id)
      return id
    }
    window['clear' + kind] = id => { timers.delete(id); clear(id) }
  }
  const balances = {}
  const proto = WebGL2RenderingContext.prototype
  for (const resource of ['Texture', 'Program', 'Shader', 'VertexArray', 'Buffer', 'Framebuffer', 'Renderbuffer']) {
    balances[resource] = 0
    for (const action of ['create', 'delete']) {
      const method = action + resource
      const original = proto[method]
      proto[method] = function (...args) {
        const result = original.apply(this, args)
        if (action === 'create' && result) balances[resource]++
        if (action === 'delete' && args[0]) balances[resource]--
        return result
      }
    }
  }
  window.resourceStats = () => ({ timers: timers.size, balances })
}

async function cycles(page, target, session, errors) {
  const count = Number(process.env.PERF_CYCLES)
  assert(Number.isInteger(count) && count > 0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await target.send('DOM.enable')
  const samples = []
  for (let visit = 0; visit <= count; visit++) {
    if (visit) {
      await page.keyboard.press('m')
      await page.locator('.personal-room[data-status="ready"]').waitFor()
      await playFishing(page)
      await page.locator('.personal-room__exit').click()
      await page.locator('.personal-room').waitFor({ state: 'detached' })
    }
    await pause(800)
    const beforeGC = (await processSample(session)).totals
    const heap = async () => round((await target.send('Runtime.getHeapUsage')).usedSize / 1024 ** 2)
    const heapBeforeMiB = await heap()
    await target.send('HeapProfiler.collectGarbage')
    const { detachedNodes } = await target.send('DOM.getDetachedDomNodes')
    const sample = {
      visit, beforeGC, heapBeforeMiB, afterGC: (await processSample(session)).totals, heapMiB: await heap(),
      ...await target.send('Memory.getDOMCounters'), detachedRoots: detachedNodes.length,
      workers: page.workers().length, ...await page.evaluate(() => window.resourceStats()),
    }
    samples.push(sample)
    console.log(JSON.stringify(sample))
  }
  await writeFile(join(output, 'cycles.json'), JSON.stringify(samples, null, 2) + '\n')
  if (process.env.PERF_PRESSURE === '1') {
    // Diagnostic only, after all measured visits. Chromium may evict native caches.
    const snapshot = async () => ({
      ...((await processSample(session)).totals),
      ...await target.send('Runtime.getHeapUsage'),
    })
    const collected = await snapshot()
    await pause(5000)
    const idle = await snapshot()
    await session.send('Memory.simulatePressureNotification', { level: 'critical' })
    await pause(2000)
    const pressure = await snapshot()
    await writeFile(join(output, 'pressure.json'), JSON.stringify({ collected, idle, pressure }, null, 2) + '\n')
  }
  assert.deepEqual(errors, [])
  for (const sample of samples) {
    assert.equal(sample.workers, 0)
    assert(Object.values(sample.balances).every(n => n === 0))
  }
}

async function run(index) {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: chromeArgs,
  })
  try {
    const page = await browser.newPage({ viewport, deviceScaleFactor, locale: 'en-US', timezoneId: 'Asia/Jakarta' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const session = await browser.newBrowserCDPSession()
    const target = await page.context().newCDPSession(page)
    await target.send('Performance.enable')
    const renderer = (await session.send('SystemInfo.getInfo')).gpu.auxAttributes.glRenderer
    if (process.env.PERF_CYCLES) await page.addInitScript(trackResources)
    await enter(page)
    if (process.env.PERF_CYCLES) return await cycles(page, target, session, errors)
    const load = await page.evaluate(() => ({
      domContentMs: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
      firstContentfulMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
      playReadyMs: performance.now(),
    }))
    const startAssets = await assets(page)
    const home = await sample(page, target, session)
    const scroll = await sample(page, target, session, async () => {
      for (const biome of [1, 2, 3, 4, 5]) await move(page, biome)
    })
    const tourAssets = await assets(page)
    if (process.env.PERF_TOUR_ONLY === '1') {
      assert.deepEqual(errors, [])
      return { load, home, scroll, startAssets, tourAssets }
    }
    await move(page, 0)
    const roomEntry = await sample(page, target, session, async () => {
      await page.keyboard.press('m')
      await page.locator('.personal-room[data-status="ready"]').waitFor({ timeout: 30000 })
    })
    const room = await sample(page, target, session)
    await playFishing(page)
    const fishing = await sample(page, target, session)
    await page.locator('.personal-room__exit').click()
    await page.locator('.personal-room').waitFor({ state: 'detached' })
    const afterRoom = await sample(page, target, session)
    assert.deepEqual(errors, [])
    const result = { load, home, scroll, roomEntry, room, fishing, afterRoom, startAssets, tourAssets, allAssets: await assets(page) }
    console.log(JSON.stringify({ run: index, chromium: browser.version(), renderer, viewport, deviceScaleFactor, cpu: cpus()[0].model, ...result }))
    return result
  } finally {
    await browser.close()
  }
}

try {
  if (process.env.PERF_CYCLES) await run(1)
  else {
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
    await writeFile(join(output, 'benchmark.json'), JSON.stringify({ summary, runs }, null, 2) + '\n')
  }
} finally {
  server.close()
}
