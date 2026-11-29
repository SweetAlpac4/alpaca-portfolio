// An exposed tile flashes one beat before the sensor reaches it. Wool absorbs the pulse.
export const PASSAGE = [
  'S..w###',
  '.##...#',
  'w.###.#',
  '#.##..E',
  '#w..w#.',
  '####w.w',
]
export const WIDTH = PASSAGE[0].length
export const tiles = PASSAGE.join('')
export const ENTRANCE = tiles.indexOf('S')
export const EXIT = tiles.indexOf('E')
export const BEAT_LIMIT = 40
export const BEAT_MS = 750

export function adjacent(a: number, b: number) {
  return Math.abs(a % WIDTH - b % WIDTH) + Math.abs(Math.floor(a / WIDTH) - Math.floor(b / WIDTH)) === 1
}

export function sensor(tile: number, beat: number) {
  if (tiles[tile] !== '.') return 'safe'
  const phase = (beat + tile % WIDTH + 2 * Math.floor(tile / WIDTH)) % 5
  return phase === 0 ? 'pulse' : phase === 4 ? 'warning' : 'quiet'
}

export type Journey = {
  started: boolean
  pos: number
  beat: number
  strikes: number
  carrying: boolean
  moved: boolean
  outcome: 'playing' | 'won' | 'caught' | 'timeout'
}

export function createJourney(): Journey {
  return { started: false, pos: ENTRANCE, beat: 0, strikes: 0, carrying: false, moved: false, outcome: 'playing' }
}

export function moveJourney(state: Journey, to: number): Journey {
  if (state.outcome !== 'playing' || state.strikes >= 2 || state.beat >= BEAT_LIMIT || state.moved
    || !Number.isInteger(to) || !tiles[to] || tiles[to] === '#' || !adjacent(state.pos, to)) return state
  const strikes = Math.min(2, state.strikes + Number(sensor(to, state.beat) === 'pulse'))
  return {
    ...state, started: true, pos: to, moved: true, strikes,
    carrying: state.carrying || to === EXIT,
    outcome: strikes >= 2 ? 'caught' : to === ENTRANCE && state.carrying ? 'won' : 'playing',
  }
}

export function advanceJourney(state: Journey): Journey {
  if (!state.started || state.outcome !== 'playing' || state.strikes >= 2 || state.beat >= BEAT_LIMIT) return state
  const beat = state.beat + 1
  const strikes = Math.min(2, state.strikes + Number(sensor(state.pos, beat) === 'pulse'))
  return { ...state, beat, strikes, moved: false, outcome: strikes >= 2 ? 'caught' : beat >= BEAT_LIMIT ? 'timeout' : 'playing' }
}

export function toggleRune(mask: number, cell: number) {
  for (let i = 0; i < 9; i++) {
    if (Math.abs(i % 3 - cell % 3) + Math.abs(Math.floor(i / 3) - Math.floor(cell / 3)) <= 1) mask ^= 1 << i
  }
  return mask
}

// Scramble a solved furnace with five distinct moves so reversing them always works.
export function furnacePuzzle(rng = Math.random) {
  const cells = Array.from({ length: 9 }, (_, i) => i)
  let mask = 511
  for (let i = 0; i < 5; i++) {
    const [cell] = cells.splice(Math.floor(rng() * cells.length), 1)
    mask = toggleRune(mask, cell)
  }
  return mask
}
