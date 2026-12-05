import { execFile } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'

const run = promisify(execFile)
const appNames = new Set(['ghostty', 'vim', 'gvim', 'nvim'])
const scanInterval = 5_000
const publishInterval = 15_000
const endpoint = new URL(process.env.JUKEBOX_WORK_ENDPOINT ?? 'https://fbtbklusxysvfhqvgmlo.supabase.co/functions/v1/jukebox-work-presence')
const token = process.env.JUKEBOX_WORK_TOKEN

if (endpoint.protocol !== 'https:' || !token || !process.getuid) {
  console.error('The work reporter needs Linux, an HTTPS endpoint, and JUKEBOX_WORK_TOKEN.')
  process.exit(1)
}

const shutdown = new AbortController()
process.once('SIGINT', () => shutdown.abort())
process.once('SIGTERM', () => shutdown.abort())

function publish(working) {
  return fetch(endpoint, {
    method: working ? 'PUT' : 'DELETE',
    headers: { 'X-Jukebox-Work-Token': token },
    redirect: 'error',
    signal: AbortSignal.timeout(5_000),
  })
}

let published
let lastPublishedAt = 0
let failed = false
while (!shutdown.signal.aborted) {
  try {
    const { stdout } = await run('ps', ['-u', String(process.getuid()), '-o', 'comm='], { timeout: 3_000 })
    const working = stdout.split('\n').some(name => appNames.has(name.trim()))
    if (published !== working || (working && Date.now() - lastPublishedAt >= publishInterval)) {
      const response = await publish(working)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      published = working
      lastPublishedAt = Date.now()
    }
    failed = false
  } catch {
    if (!failed) console.error('Work status could not be published. Retrying automatically.')
    failed = true
  }
  await delay(scanInterval, undefined, { signal: shutdown.signal }).catch(() => {})
}

if (published) await publish(false).catch(() => {})
