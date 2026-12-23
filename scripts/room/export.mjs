// Export the exact runtime mesh and its lightmap UVs for the offline bake.
// Requires Playwright as a development tool and a running Vite server.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
const origin = process.env.ROOM_ORIGIN || 'http://127.0.0.1:5175'
const destination = 'node_modules/.cache/room-bake'
await mkdir(destination, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  await page.goto(origin)
  const data = await page.evaluate(async () => {
    const { createRoomGeometry } = await import('/src/lib/roomGeometry.ts')
    const { expand } = await import('/scripts/room/expand.mjs')
    const mesh = createRoomGeometry()
    const indices = mesh.indices.subarray(0, mesh.visibleVertexCount)
    const encode = array => {
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
      let binary = ''
      for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
      return btoa(binary)
    }
    const colors = Array.from({ length: 38 }, (_, i) => {
      const offset = ((Math.floor(i / 8) * 64 + 32) * 512 + i % 8 * 64 + 32) * 4
      return Array.from(mesh.atlas.subarray(offset, offset + 3))
    })
    return { vertices: encode(expand(mesh.vertices, indices, 11)), uv: encode(expand(mesh.lightUvs, indices, 2)), count: mesh.visibleVertexCount, size: mesh.lightmapSize, colors }
  })
  await writeFile(`${destination}/vertices.bin`, Buffer.from(data.vertices, 'base64'))
  await writeFile(`${destination}/uv.bin`, Buffer.from(data.uv, 'base64'))
  await writeFile(`${destination}/mesh.json`, JSON.stringify({ count: data.count, size: data.size, colors: data.colors }))
  console.log(`Exported ${data.count} vertices, ${data.size}px lightmap`)
} finally { await browser.close() }
