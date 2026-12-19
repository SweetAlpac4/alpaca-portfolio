import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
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
    return Number(/^Pss:\s+(\d+)/m.exec(stat)?.[1] ?? 0)
  }))
  return {
    processInfo,
    gpuPssMiB: memory[0] ? round(processInfo.filter(process => process.type === 'GPU')
      .reduce((sum, process) => sum + (memory[pids.indexOf(process.id)] ?? 0), 0) / 1024) : null,
    pssMiB: memory[0] ? round(memory.reduce((total, pss) => total + pss, 0) / 1024) : null,
  }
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
    pssMiB: after.pssMiB,
    gpuPssMiB: after.gpuPssMiB,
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
    await enter(page)
    const startAssets = await assets(page)
    const home = await sample(page, target, session)
    const scroll = await sample(page, target, session, async () => {
      for (const biome of [1, 2, 3, 4, 5]) await move(page, biome)
    })
    const tourAssets = await assets(page)
    await move(page, 0)
    const roomEntry = await sample(page, target, session, async () => {
      await page.keyboard.press('m')
      await page.locator('.personal-room[data-status="ready"]').waitFor({ timeout: 30000 })
    })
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
    const result = { home, scroll, roomEntry, room, fishing, afterRoom, startAssets, tourAssets, allAssets: await assets(page) }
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
  await writeFile(join(output, 'benchmark.json'), JSON.stringify({ summary, runs }, null, 2) + '\n')
} finally {
  server.close()
}
