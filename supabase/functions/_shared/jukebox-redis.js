/**
 * @param {string} url
 * @param {string} token
 * @param {...(string | number)} command
 */
export async function runRedisCommand(url, token, ...command) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    redirect: 'error',
    signal: AbortSignal.timeout(2_000),
  })
  if (!response.ok) throw new Error('Jukebox storage unavailable')
  const body = await response.json()
  if (!body || !Object.hasOwn(body, 'result')) throw new Error('Jukebox storage command failed')
  return body.result
}
