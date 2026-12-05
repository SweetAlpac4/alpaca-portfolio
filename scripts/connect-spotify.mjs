// Run locally as the Spotify account owner; do not run on a public server.
import { createHash, randomBytes } from 'node:crypto'
import { createServer } from 'node:http'

const clientId = process.argv[2]
if (!/^[a-f0-9]{32}$/i.test(clientId ?? '')) {
  console.error('Usage: node scripts/connect-spotify.mjs YOUR_SPOTIFY_CLIENT_ID')
  process.exit(1)
}

const host = '127.0.0.1'
const port = 4389
const redirect = `http://${host}:${port}/callback`
const state = randomBytes(32).toString('base64url')
const verifier = randomBytes(48).toString('base64url')
const challenge = createHash('sha256').update(verifier).digest('base64url')
const authorize = new URL('https://accounts.spotify.com/authorize')
authorize.search = new URLSearchParams({
  client_id: clientId,
  response_type: 'code',
  redirect_uri: redirect,
  scope: 'user-read-playback-state',
  code_challenge_method: 'S256',
  code_challenge: challenge,
  state,
}).toString()

let accepted = false
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  const url = new URL(req.url ?? '/', redirect)
  if (req.method !== 'GET' || url.pathname !== '/callback' || url.searchParams.get('state') !== state || accepted) {
    res.writeHead(400).end('Invalid or expired Spotify sign-in request.')
    return
  }
  accepted = true
  try {
    const code = url.searchParams.get('code')
    if (!code || url.searchParams.has('error')) throw new Error('Not authorized')
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        code,
        redirect_uri: redirect,
        code_verifier: verifier,
      }),
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) throw new Error('Token exchange failed')
    const body = await response.json()
    if (typeof body.refresh_token !== 'string' || !body.refresh_token) throw new Error('Missing refresh token')
    res.end('Spotify is connected. Return to your terminal to finish.')
    console.log('\nCopy this secret directly into the Vercel Preview environment variable SPOTIFY_REFRESH_TOKEN. Do not share it or commit it.\n')
    console.log(body.refresh_token)
  } catch {
    process.exitCode = 1
    res.writeHead(400).end('Spotify did not connect. Check your redirect URL and try again.')
    console.error('Spotify did not connect. Nothing was saved.')
  } finally {
    server.close()
  }
})
server.on('error', error => {
  console.error(`Could not open the local callback: ${error.code ?? 'unknown error'}`)
  process.exitCode = 1
})
server.listen(port, host, () => {
  console.log(`Open this URL on this computer within five minutes:\n${authorize.href}`)
})
setTimeout(() => server.close(), 5 * 60 * 1000).unref()
