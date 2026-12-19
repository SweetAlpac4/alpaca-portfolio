import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'

export async function serve(directory) {
  const root = resolve(directory)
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
  return { server, url: `http://127.0.0.1:${server.address().port}` }
}
