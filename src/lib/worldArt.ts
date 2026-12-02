import { DRAGON_BODY, DRAGON_WING } from './dragonArt'
import { getTimePhase, type FishingTimePhase } from './fishingTime'

// Hand-drawn canvas art. Coordinates are logical pixels, never image assets.
export const WORLD_WIDTH = 640
export const WORLD_HEIGHT = 360
export const SKY_ART = '/img/worlds/sky.webp'
export const FURNACE_ENTRY_MS = 2650
export const NETHER_ENTRY_MS = 2800
export const FLIGHT_ENTRY_MS = 10700
export const FISHING_ENTRY_MS = 1850
export type WorldId = 'fishing' | 'cave' | 'silent-steps' | 'furnace' | 'nether' | 'flight'
export type WorldFlags = { hasWardenRod?: boolean; soulFlame?: boolean; dragonReturns?: boolean; timePhase?: FishingTimePhase }
type Ctx = CanvasRenderingContext2D
type Point = [number, number]
const noise = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const rect = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
function pixelLine(c: Ctx, color: string, from: Point, to: Point, width = 1) {
  let [x, y] = from.map(Math.round)
  const [endX, endY] = to.map(Math.round)
  const dx = Math.abs(endX - x), dy = -Math.abs(endY - y)
  const sx = x < endX ? 1 : -1, sy = y < endY ? 1 : -1
  let error = dx + dy
  while (true) {
    rect(c, color, x, y, width, width)
    if (x === endX && y === endY) break
    const double = error * 2
    if (double >= dy) { error += dy; x += sx }
    if (double <= dx) { error += dx; y += sy }
  }
}
// Scanline fill keeps diagonal silhouettes on the same pixel grid as the details.
function poly(c: Ctx, color: string, points: Point[]) {
  const min = Math.floor(Math.min(...points.map(p => p[1])))
  const max = Math.ceil(Math.max(...points.map(p => p[1])))
  for (let y = min; y < max; y++) {
    const xs: number[] = []
    points.forEach(([x1, y1], i) => {
      const [x2, y2] = points[(i + 1) % points.length]
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
    })
    xs.sort((a, b) => a - b)
    for (let i = 0; i < xs.length - 1; i += 2) rect(c, color, xs[i], y, xs[i + 1] - xs[i], 1)
  }
}
function bands(c: Ctx, colors: string[], y = 0, h = 360) {
  colors.forEach((color, i) => rect(c, color, 0, y + i * h / colors.length, 640, Math.ceil(h / colors.length)))
}
function specks(c: Ctx, colors: string[], x: number, y: number, w: number, h: number, count: number, seed: number) {
  for (let i = 0; i < count; i++) rect(c, colors[i % colors.length], x + noise(seed + i) * w, y + noise(seed + i + 92) * h, 1 + noise(i + 5) * 5, i % 6 ? 1 : 2)
}
function pine(c: Ctx, x: number, y: number, h: number, colors = ['#193d3b', '#2e5544', '#52805a']) {
  rect(c, '#514538', x - 1, y - h * .6, 3, h * .6)
  for (let i = 0; i < 5; i++) {
    const top = y - h + i * h * .14, half = (i + 1) * h * .065
    poly(c, colors[0], [[x, top], [x + half, top + h * .3], [x - half, top + h * .3]])
    poly(c, colors[1], [[x, top + 2], [x - half, top + h * .3], [x, top + h * .25]])
    rect(c, colors[2], x - half + 2, top + h * .28, half * .6, 1)
  }
}
function stone(c: Ctx, x: number, y: number, w: number, h: number, colors = ['#313c45', '#53616a', '#788383']) {
  poly(c, colors[0], [[x, y + 3], [x + w, y], [x + w, y + h], [x + 4, y + h], [x, y + h - 3]])
  poly(c, colors[1], [[x, y + 3], [x + 5, y], [x + w - 3, y], [x + w, y + 3], [x + w - 6, y + 6], [x + 2, y + 6]])
  rect(c, colors[2], x + 5, y + 1, Math.max(2, w - 10), 1)
  specks(c, [colors[1], colors[0]], x + 2, y + 7, w - 4, Math.max(2, h - 8), 5, x + y)
}
function bricks(c: Ctx, x: number, y: number, w: number, h: number, colors = ['#29323d', '#3a4753', '#4d5b65']) {
  rect(c, colors[0], x, y, w, h)
  for (let row = 0; row < h / 12; row++) {
    for (let col = 0; col < w / 24; col++) {
      const xx = x + col * 24 + (row % 2 ? -12 : 0), yy = y + row * 12
      const left = Math.max(x, xx), right = Math.min(x + w, xx + 22)
      if (right <= left) continue
      rect(c, colors[1], left, yy + 1, right - left, Math.min(10, y + h - yy - 1))
      rect(c, colors[2], left + 1, yy + 1, Math.max(1, right - left - 2), 1)
      if (noise(xx + yy) > .55) rect(c, colors[0], left + 4, yy + 7, Math.min(6, right - left - 4), 1)
    }
  }
}
function lantern(c: Ctx, x: number, y: number, soul = false) {
  rect(c, '#252a30', x + 2, y - 9, 2, 10)
  rect(c, '#26343b', x - 3, y, 12, 16)
  rect(c, soul ? '#4e9a9a' : '#cc8149', x - 1, y + 2, 8, 10)
  rect(c, soul ? '#99e6cf' : '#f8d18b', x + 1, y + 3, 4, 8)
  rect(c, soul ? '#d4fae0' : '#fff2bd', x + 2, y + 3, 2, 5)
  rect(c, '#6d7774', x - 4, y - 1, 14, 2)
  rect(c, '#56615e', x - 4, y + 14, 14, 2)
}
function crystal(c: Ctx, x: number, y: number, size: number, color = '#8bc8c7') {
  poly(c, '#324d62', [[x - size / 2, y - size], [x, y - size * 1.7], [x + size / 2, y - size], [x + size / 3, y], [x - size / 3, y]])
  poly(c, color, [[x, y - size * 1.7], [x + size / 2, y - size], [x, y - 2]])
  rect(c, '#d8f1dc', x, y - size * 1.4, 1, size * .5)
}
function crate(c: Ctx, x: number, y: number, w = 25, h = 24) {
  rect(c, '#3b302a', x, y, w, h)
  rect(c, '#72563c', x + 2, y + 2, w - 4, h - 4)
  for (let i = 4; i < w - 2; i += 6) rect(c, '#59412f', x + i, y + 2, 1, h - 4)
  rect(c, '#ad8758', x, y, w, 3)
  rect(c, '#947047', x, y + h - 4, w, 3)
  rect(c, '#a3855a', x + 2, y + 2, 3, h - 4)
  rect(c, '#261f24', x + 3, y + 4, 1, 1)
}

const LAKE_PALETTES = {
  day: {
    sky: ['#527d99', '#6a9eae', '#8ab9bf', '#afd0c6', '#d5ddbd'],
    water: ['#5b8f96', '#4e828c', '#3d727f', '#306372', '#275464', '#214454'],
    mountains: ['#88aaa9', '#c1d4c4', '#608b91'], trees: ['#355c64', '#416d6a', '#618576'],
    clouds: ['#c5d8c8', '#dae2cc', '#aac7c3'], light: '#fff0be', ripple: '#81aaa7', shade: 'transparent',
  },
  dawn: {
    sky: ['#535f83', '#82829b', '#b5a0ad', '#d4b3af', '#e5c5a4'],
    water: ['#9d949f', '#7e8697', '#63788c', '#4d687e', '#39596f', '#29485e'],
    mountains: ['#9896a9', '#cbc2c1', '#707f98'], trees: ['#394f64', '#4a676d', '#71857d'],
    clouds: ['#c9b4b9', '#e5c8bc', '#a79cae'], light: '#ffe0ac', ripple: '#b7b0b0', shade: '#3d355324',
  },
  dusk: {
    sky: ['#3d456b', '#655e84', '#99778f', '#c395a0', '#e4b29c'],
    water: ['#a0889d', '#81778f', '#666780', '#505772', '#3d4863', '#2b3851'],
    mountains: ['#8c829d', '#c6abb6', '#626981'], trees: ['#35445c', '#46576a', '#6e7280'],
    clouds: ['#c69ba9', '#e7baa9', '#a189a1'], light: '#ffd0a0', ripple: '#c8a8b1', shade: '#29264542',
  },
  night: {
    sky: ['#101b32', '#17243c', '#20304a', '#2a3e56', '#3a5065'],
    water: ['#36556d', '#2c4963', '#253e58', '#20364e', '#1b2d43', '#172638'],
    mountains: ['#364963', '#82909c', '#283c54'], trees: ['#182d40', '#223b4b', '#3e5360'],
    clouds: ['#44586c', '#526579', '#354b63'], light: '#d8e3d4', ripple: '#6a8c9e', shade: '#0b193376',
  },
} satisfies Record<FishingTimePhase, { sky: string[]; water: string[]; mountains: string[]; trees: string[]; clouds: string[]; light: string; ripple: string; shade: string }>

// The shoreline and water mask use exactly the same vertices.
const LAKE_BANK: Point[] = [[640, 155], [602, 161], [574, 174], [541, 184], [522, 200], [500, 217], [493, 236], [505, 254], [500, 277], [482, 301], [469, 332], [454, 360]]
const DOCK_CORNERS: Point[] = [[410, 251], [452, 231], [594, 291], [551, 322]]

function lake(c: Ctx, flags: WorldFlags = {}) {
  const phase = flags.timePhase ?? getTimePhase(), p = LAKE_PALETTES[phase]
  bands(c, p.sky, 0, 160)
  if (phase === 'night') {
    for (let i = 0; i < 92; i++) rect(c, i % 4 ? '#8299af' : '#cad6cf', noise(i + 43) * 640, noise(i + 86) * 95, i % 13 ? 1 : 2, 1)
  }
  const sunY = phase === 'dawn' || phase === 'dusk' ? 100 : 47
  rect(c, p.light, 414, sunY, 25, 25)
  if (phase === 'night') {
    rect(c, '#9bafb4', 417, sunY + 14, 8, 6)
    rect(c, '#bccbc4', 430, sunY + 3, 6, 7)
  } else rect(c, '#fff2ca', 416, sunY + 1, 21, 20)
  for (const [x, y, w] of [[45, 35, 80], [242, 23, 108], [467, 51, 113], [147, 70, 61]]) {
    rect(c, p.clouds[0], x, y + 6, w, 4)
    rect(c, p.clouds[1], x + 13, y, w * .65, 7)
    rect(c, p.clouds[2], x + 5, y + 10, w * .78, 2)
  }
  poly(c, p.mountains[0], [[0, 131], [56, 97], [89, 109], [143, 51], [198, 113], [242, 86], [287, 123], [338, 94], [380, 126], [477, 69], [529, 116], [580, 92], [640, 125], [640, 158], [0, 158]])
  poly(c, p.mountains[1], [[119, 77], [143, 51], [170, 83], [151, 73], [143, 80], [136, 70], [129, 81]])
  poly(c, p.mountains[2], [[0, 145], [58, 117], [122, 140], [189, 113], [256, 146], [308, 124], [372, 143], [428, 120], [482, 143], [560, 111], [640, 137], [640, 165], [0, 165]])
  for (let i = 0; i < 100; i++) pine(c, i * 6.5, 158 + noise(i) * 4, 10 + noise(i + 5) * 27, p.trees)
  bands(c, p.water, 160, 200)
  specks(c, [p.water[2], p.water[1], p.water[3]], 0, 165, 640, 195, 380, 300)
  poly(c, '#23473d', [[0, 156], [73, 170], [136, 189], [103, 198], [0, 192]])
  poly(c, '#4a7150', [[0, 155], [73, 169], [134, 189], [99, 190], [0, 181]])
  poly(c, '#2b4037', [...LAKE_BANK, [640, 360]])
  poly(c, '#8b8765', LAKE_BANK.map(([x, y]) => [x + 3, y - 3] as Point).concat([[640, 360]]))
  poly(c, '#4d704b', LAKE_BANK.map(([x, y]) => [x + 10, y - 8] as Point).concat([[640, 360]]))
  // The cabin sits behind a lawn, stone footing and path, clear of the water.
  poly(c, '#6d7953', [[533, 218], [600, 217], [613, 248], [579, 289], [556, 292], [579, 247]])
  for (let i = 0; i < 55; i++) {
    const x = 535 + noise(i + 18) * 105, y = 229 + noise(i + 75) * 128
    rect(c, i % 3 ? '#5e7f51' : '#8a9a63', x, y, 2, 3)
  }
  for (const [x, y, h] of [[28, 179, 97], [65, 182, 62], [104, 189, 42], [632, 207, 122], [615, 192, 80], [581, 174, 57]]) pine(c, x, y, h)
  // Cabin front and side, with a raised stone foundation and a shaded porch.
  poly(c, '#3c493c', [[531, 219], [606, 216], [623, 224], [615, 234], [537, 233]])
  bricks(c, 535, 212, 68, 12, ['#414b48', '#65716a', '#91988a'])
  poly(c, '#434b40', [[603, 172], [620, 165], [620, 215], [603, 223]])
  rect(c, '#74563d', 537, 168, 66, 45)
  for (let y = 170; y < 212; y += 5) {
    rect(c, '#9b7950', 538, y, 64, 3)
    rect(c, '#c0a06b', 539, y, 61, 1)
    pixelLine(c, '#6b523d', [604, y], [619, y - 7])
  }
  poly(c, '#342f2d', [[524, 169], [548, 138], [609, 138], [631, 168]])
  poly(c, '#765a4a', [[524, 165], [549, 136], [608, 136], [630, 165]])
  for (let y = 142; y < 165; y += 5) {
    const expansion = (y - 136) * .83
    rect(c, '#aa8263', 549 - expansion, y, 59 + expansion * 1.65, 1)
    for (let x = 553; x < 605; x += 11) rect(c, '#5f493d', x + (y % 2 ? 3 : 0), y + 1, 1, 3)
  }
  rect(c, '#d2b681', 531, 166, 79, 3)
  rect(c, '#4e382b', 579, 182, 16, 31)
  rect(c, '#8b6a44', 581, 184, 12, 27)
  rect(c, '#d2b17a', 590, 198, 2, 2)
  rect(c, '#403a30', 545, 180, 25, 23)
  rect(c, phase === 'night' || phase === 'dusk' ? '#eac482' : '#91b8ae', 548, 183, 19, 17)
  rect(c, '#5b4934', 556, 183, 2, 17)
  rect(c, '#5b4934', 548, 191, 19, 2)
  rect(c, '#ad9164', 544, 202, 27, 3)
  bricks(c, 598, 122, 12, 22, ['#484b49', '#737771', '#9ca192'])
  rect(c, '#a6a893', 596, 121, 16, 3)
  stone(c, 578, 215, 23, 5)
  stone(c, 576, 221, 28, 5)
  for (const [x, y] of [[580, 234], [575, 249], [565, 266], [558, 282]]) stone(c, x, y, 12, 4, ['#58634d', '#99a080', '#b0ad8d'])
  // Foreground grass and lilies frame the open casting area.
  poly(c, '#243a31', [[0, 280], [32, 271], [73, 293], [125, 360], [0, 360]])
  for (let i = 0; i < 110; i++) {
    const x = noise(i + 51) * 90, y = 286 + x * .35 + noise(i + 18) * 57
    rect(c, i % 3 ? '#48644a' : '#739064', x, y, 2, -4 - noise(i) * 11)
  }
  for (const [x, y] of [[115, 259], [135, 268], [465, 213], [484, 222], [174, 318]]) {
    rect(c, '#163d48', x - 2, y + 2, 17, 4)
    rect(c, '#4d7958', x, y, 14, 3)
    rect(c, '#8a9b6c', x + 2, y, 7, 1)
    rect(c, '#c18fa3', x + 6, y - 3, 3, 3)
    rect(c, '#f4c9c2', x + 7, y - 4, 2, 2)
  }
  dock(c)
  // Tint the bank and wood at night, then restore the small warm light sources.
  rect(c, p.shade, 0, 160, 640, 200)
  poly(c, p.shade, [[528, 160], [549, 136], [608, 136], [626, 160]])
  rect(c, p.shade, 596, 121, 16, 15)
  if (phase === 'night' || phase === 'dusk') {
    rect(c, '#ebc681', 548, 183, 19, 17)
    rect(c, '#65513e', 556, 183, 2, 17)
    rect(c, '#65513e', 548, 191, 19, 2)
    poly(c, '#d7b47325', [[548, 205], [567, 205], [580, 240], [528, 241]])
    poly(c, '#efc57b20', [[472, 241], [489, 241], [518, 274], [452, 268]])
  }
  lantern(c, 479, 228)
}
function dock(c: Ctx) {
  const [a, b, endB, endA] = DOCK_CORNERS
  const along = (from: Point, to: Point, t: number): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
  // Supports go into the lake, and the far end visibly joins the bank path.
  poly(c, '#172f3955', [[410, 268], [454, 246], [589, 308], [549, 338]])
  for (const [x, y] of [[413, 252], [455, 234], [477, 285], [521, 264]]) {
    rect(c, '#433b31', x, y, 6, 26)
    rect(c, '#7f7554', x, y, 2, 26)
    rect(c, '#2b4848', x, y + 22, 6, 4)
  }
  poly(c, '#4b3b2d', [a, b, endB, endA, [endA[0], endA[1] + 7], [a[0], a[1] + 7]])
  poly(c, '#685039', DOCK_CORNERS)
  for (let i = 0; i < 18; i++) {
    const t = i / 18, n = (i + .87) / 18
    const left = along(a, endA, t), right = along(b, endB, t)
    poly(c, i % 3 ? '#a18258' : '#92734b', [left, right, along(b, endB, n), along(a, endA, n)])
    pixelLine(c, '#c8a977', left, right)
    const grainStart = along(left, right, .22 + noise(i) * .14)
    const grainEnd = along(left, right, .48 + noise(i + 1) * .15)
    pixelLine(c, '#776044', [grainStart[0] + 2, grainStart[1] + 2], [grainEnd[0] + 2, grainEnd[1] + 2])
    for (const f of [.1, .89]) { const nail = along(left, right, f); rect(c, '#524a3c', nail[0] + 1, nail[1] + 2, 1, 1) }
  }
  // Rear rail stays behind Steve; the fishing edge is deliberately open.
  pixelLine(c, '#594632', [466, 214], [592, 267], 3)
  pixelLine(c, '#c2a06a', [466, 213], [592, 266], 2)
  pixelLine(c, '#846846', [466, 226], [592, 279], 2)
  for (const [x, y] of [[466, 237], [527, 263], [588, 290], [548, 321]]) {
    rect(c, '#534333', x, y - 24, 6, 31)
    rect(c, '#ad8f5e', x, y - 24, 2, 29)
    rect(c, '#d2b580', x - 1, y - 25, 8, 3)
  }
  pixelLine(c, '#987a51', [490, 268], [548, 297], 3)
  rect(c, '#7d6c51', 412, 247, 10, 3)
  rect(c, '#a59c7b', 414, 245, 6, 2)
  crate(c, 560, 284, 17, 19)
  rect(c, '#536167', 508, 284, 10, 10)
  rect(c, '#a6b2a6', 507, 283, 12, 2)
  rect(c, '#33474c', 510, 282, 6, 2)
}
function fishingSteve(c: Ctx, t: number, phase: FishingTimePhase, warden: boolean, cast: number | null) {
  const breathe = Math.round(Math.sin(t * 1.7) * .55), bob = Math.round(Math.sin(t * 2))
  let tip: Point = [404, 201 + breathe], hand: Point = [435, 243 + breathe]
  let bobber: Point = [385, 255 + bob]
  const release = .58, landing = 1.16
  if (cast !== null) {
    const windup = Math.min(1, cast / .36)
    const swing = Math.max(0, Math.min(1, (cast - .36) / (release - .36)))
    const followThrough = Math.max(0, Math.min(1, (cast - release) / .45))
    const angle = -2.2 + 1.12 * windup - 1.79 * swing + .30 * followThrough
    hand = [435 + 5 * windup - 12 * swing, 243 - 4 * swing]
    tip = [hand[0] + 52 * Math.cos(angle), hand[1] + 52 * Math.sin(angle)]
    if (cast < release) {
      bobber = [385 + (tip[0] - 385) * windup, 255 + (tip[1] + 8 - 255) * windup]
    } else {
      const flight = Math.min(1, (cast - release) / (landing - release))
      bobber = [378 - 32 * flight, 233 + 25 * flight - 39 * 4 * flight * (1 - flight)]
    }
  }
  // Steve's dark hair, blue eyes, turquoise shirt and indigo trousers.
  poly(c, '#182d344d', [[435, 262], [456, 259], [468, 266], [443, 271]])
  rect(c, '#3d3e83', 444, 247, 6, 15)
  rect(c, '#4a4b9c', 451, 247, 6, 15)
  rect(c, '#292e44', 443, 260, 7, 4)
  rect(c, '#35374f', 451, 260, 8, 4)
  rect(c, '#248b92', 442, 230 + breathe, 14, 18)
  rect(c, '#3aafb0', 443, 230 + breathe, 9, 15)
  rect(c, '#256e7c', 454, 232 + breathe, 4, 15)
  rect(c, '#a77b5b', 447, 227 + breathe, 5, 5)
  rect(c, '#a77857', 442, 216 + breathe, 13, 13)
  rect(c, '#78513e', 454, 218 + breathe, 4, 11)
  rect(c, '#c39670', 443, 220 + breathe, 10, 7)
  rect(c, '#3e2e28', 442, 214 + breathe, 14, 5)
  rect(c, '#51362b', 453, 217 + breathe, 5, 6)
  rect(c, '#ece6cd', 443, 221 + breathe, 3, 2)
  rect(c, '#576b9a', 443, 221 + breathe, 1, 2)
  rect(c, '#a87a59', 440, 224 + breathe, 3, 2)
  rect(c, '#694735', 443, 227 + breathe, 6, 2)
  if (cast === null) {
    rect(c, '#359da1', 438, 232 + breathe, 5, 9)
    rect(c, '#a87d5b', 438, 240 + breathe, 5, 5)
    rect(c, '#c39670', 432, 241 + breathe, 10, 4)
  } else {
    pixelLine(c, '#359da1', [443, 233 + breathe], [439, 237], 5)
    pixelLine(c, '#c39670', [439, 237], hand, 4)
  }
  // One continuous rod and line connect his hand to the bobber.
  pixelLine(c, warden ? '#25464c' : '#5d4330', hand, tip, 2)
  pixelLine(c, warden ? '#85beb2' : '#c5a06a', [hand[0] - 1, hand[1] - 1], tip)
  rect(c, warden ? '#77b7ac' : '#929787', hand[0] - 3, hand[1] - 2, 4, 4)
  const slack: Point = cast === null ? [392, 216] : [(tip[0] + bobber[0]) / 2, (tip[1] + bobber[1]) / 2 + 4]
  pixelLine(c, '#a9b8b2', tip, slack)
  pixelLine(c, '#a9b8b2', slack, bobber)
  rect(c, '#b65f51', bobber[0] - 1, bobber[1] + 1, 3, 3)
  rect(c, '#f0ddad', bobber[0] - 1, bobber[1] - 1, 3, 2)
  if (phase !== 'day') rect(c, phase === 'night' ? '#14284442' : '#4131521f', 438, 214, 22, 50)
  if (cast === null || cast >= landing) {
    const splash = cast === null ? 0 : Math.min(1, (cast - landing) / .65)
    const radius = cast === null ? 4 + Math.floor(t * 3) % 7 : 5 + splash * 19
    c.globalAlpha = cast === null ? .35 : .8 * (1 - splash)
    rect(c, '#a1bbc0', bobber[0] - radius, bobber[1] + 6, radius * 2, 1)
    if (cast !== null) {
      rect(c, '#bcdfe0', bobber[0] - 5 - splash * 21, bobber[1] - 2 - 18 * splash * (1 - splash), 2, 2)
      rect(c, '#bcdfe0', bobber[0] + 4 + splash * 16, bobber[1] - 4 - 26 * splash * (1 - splash), 2, 2)
    }
    c.globalAlpha = 1
  }
}

function cavern(c: Ctx, deep = false) {
  bands(c, deep ? ['#101c2c', '#17323b', '#1c4149', '#122e36', '#0b202a'] : ['#18232e', '#293845', '#3a4c54', '#4d5a59', '#283a40'])
  for (let layer = 0; layer < 3; layer++) {
    const colors = deep ? ['#1d3b44', '#18313b', '#102631'] : ['#40505a', '#33434d', '#27353f']
    for (let x = layer * -25; x < 640; x += 40 + layer * 9) {
      const top = 42 + noise(x + layer) * 70
      poly(c, colors[layer], [[x, 0], [x + 39, 0], [x + 39, top], [x + 27, top], [x + 27, top + 17], [x + 18, top + 17], [x + 18, top + 32], [x + 10, top + 32], [x + 10, top]])
    }
  }
  poly(c, deep ? '#112a32' : '#283a42', [[0, 255], [99, 231], [201, 251], [325, 218], [452, 222], [546, 238], [640, 220], [640, 360], [0, 360]])
  specks(c, deep ? ['#23464b', '#19323b', '#31535a'] : ['#53626a', '#3c4d58', '#64716e'], 0, 78, 640, 275, 370, 20)
}
function mine(c: Ctx) {
  cavern(c)
  poly(c, '#172630', [[402, 223], [402, 140], [419, 118], [466, 118], [484, 144], [484, 224]])
  poly(c, '#081823', [[419, 224], [419, 151], [432, 140], [458, 140], [470, 153], [470, 224]])
  poly(c, '#58605b', [[291, 360], [426, 219], [459, 219], [593, 360]])
  for (let i = 0; i < 15; i++) {
    const d = (i / 14) ** 2, y = 220 + d * 142, w = 10 + d * 121
    poly(c, '#413a33', [[442 - w, y], [442 + w, y], [445 + w, y + 2 + d * 5], [440 - w, y + 2 + d * 5]])
    rect(c, '#9c8a6b', 443 - w, y, w * 2, 1)
  }
  for (const [bottom, top] of [[319, 433], [563, 452]]) {
    poly(c, '#bec1ae', [[bottom, 360], [top, 219], [top + 2, 219], [bottom + 4, 360]])
    poly(c, '#596d74', [[bottom + 4, 360], [top + 2, 219], [top + 3, 219], [bottom + 6, 360]])
  }
  for (const [x, y, w, h] of [[405, 125, 82, 106], [357, 84, 181, 180], [281, 40, 312, 277]]) {
    const thick = Math.round(w / 17)
    for (const xx of [x, x + w]) {
      rect(c, '#40362e', xx, y, thick, h)
      rect(c, '#826344', xx + 2, y, thick * .55, h)
      rect(c, '#b79662', xx + 2, y, 2, h)
      for (let k = 0; k < h; k += 19) rect(c, '#55412f', xx + 5, y + k, thick / 2, 1)
      rect(c, '#4b5251', xx - 1, y + h * .75, thick + 2, 5)
    }
    rect(c, '#79583c', x - 7, y - 7, w + thick + 14, thick)
    rect(c, '#b38d5c', x - 7, y - 7, w + thick + 14, 3)
    poly(c, '#604b35', [[x + thick, y + 39], [x + thick, y + 19], [x + 41, y + 4], [x + 51, y + 4]])
  }
  for (const [x, y] of [[324, 92], [511, 126], [465, 158]]) lantern(c, x, y)
  for (const [x, y, color] of [[198, 161, '#6bc9ca'], [227, 191, '#6bc9ca'], [148, 229, '#c79765'], [240, 272, '#c79765'], [566, 186, '#c3a34b']] as const) {
    stone(c, x - 12, y - 10, 32, 28)
    for (let i = 0; i < 7; i++) { rect(c, color, x - 8 + noise(i + x) * 21, y - 4 + noise(i + y) * 19, 3, 2); rect(c, '#d9ead4', x - 6 + noise(i + x) * 21, y - 4 + noise(i + y) * 19, 1, 1) }
  }
  // Mine cart on the near siding, with its rim, wheels and cargo.
  crate(c, 542, 287, 36, 34)
  crate(c, 571, 270, 30, 30)
  poly(c, '#37444c', [[377, 280], [440, 280], [435, 311], [383, 311]])
  rect(c, '#859698', 375, 278, 67, 4)
  rect(c, '#647a80', 382, 284, 51, 20)
  for (const x of [389, 427]) { rect(c, '#15232e', x - 5, 309, 10, 10); rect(c, '#71848a', x - 2, 312, 4, 4) }
  for (let i = 0; i < 6; i++) stone(c, 382 + i * 8, 273 - noise(i) * 8, 12, 9)
  for (const [x, y, h] of [[60, 325, 16], [90, 337, 26], [598, 340, 23], [612, 345, 15]]) crystal(c, x, y, h)
}
// Near-path sensors also remain visible in the portrait crop.
const PASSAGE_SENSORS: Point[] = [[493, 259], [352, 300], [296, 277], [563, 286], [214, 320], [609, 340]]

function passage(c: Ctx) {
  cavern(c, true)
  for (let i = 0; i < 7; i++) {
    const x = 72 + i * 82, y = 126 + noise(i) * 39
    bricks(c, x, y, 25, 107, ['#142c36', '#1b3943', '#28505a'])
    rect(c, '#37616a', x - 3, y, 31, 4)
  }
  bands(c, ['#102d37', '#0c252f', '#091e28'], 244, 116)
  // Path across the flooded ruins, with staggered slabs and eroded edges.
  for (let i = 0; i < 10; i++) {
    const d = i / 9, y = 213 + d * d * 147, w = 28 + d * d * 159, x = 445 - d * 52
    poly(c, '#152f39', [[x - w / 2, y], [x + w / 2, y], [x + w / 2 + 6, y + 10], [x - w / 2 - 7, y + 10]])
    rect(c, '#31535c', x - w / 2, y, w, 2)
    rect(c, '#25464e', x - w / 2 + 5, y + 4, w * .4, 2)
  }
  bricks(c, 359, 112, 26, 126)
  bricks(c, 513, 112, 26, 126)
  bricks(c, 377, 88, 144, 28)
  bricks(c, 396, 72, 109, 17)
  rect(c, '#579890', 397, 74, 106, 2)
  rect(c, '#387675', 363, 121, 2, 100)
  rect(c, '#60a49a', 532, 121, 2, 100)
  poly(c, '#091e29', [[386, 233], [386, 123], [409, 110], [492, 110], [513, 126], [513, 233]])
  for (const [x, y] of [[359, 177], [530, 177]]) lantern(c, x, y, true)
  for (let i = 0; i < 130; i++) {
    const x = noise(i + 35) * 640, y = 245 + noise(i + 38) * 115
    if (Math.abs(x - 414) < 95) continue
    rect(c, ['#22535a', '#31696c', '#478d86'][i % 3], x, y, 2, 1)
  }
  for (const [x, y] of PASSAGE_SENSORS) {
    stone(c, x - 10, y, 22, 10, ['#102b34', '#24505a', '#3c787b'])
    poly(c, '#428e8b', [[x - 8, y], [x - 16, y - 17], [x - 12, y - 19], [x - 5, y - 5]])
    poly(c, '#428e8b', [[x + 8, y], [x + 16, y - 17], [x + 12, y - 19], [x + 5, y - 5]])
    rect(c, '#84cabb', x - 3, y - 2, 6, 3)
  }
  crystal(c, 450, 217, 15, '#9fd9c5')
}
function forge(c: Ctx) {
  bands(c, ['#141c2b', '#212b39', '#2c3842', '#1b2935'])
  bricks(c, 0, 30, 640, 231, ['#1c2733', '#293642', '#354652'])
  for (const x of [51, 190, 586]) { bricks(c, x, 18, 25, 246); rect(c, '#677574', x - 3, 52, 31, 4) }
  poly(c, '#283641', [[0, 294], [260, 247], [480, 249], [640, 281], [640, 360], [0, 360]])
  for (let y = 268; y < 360; y += 19) rect(c, '#3b4b54', 0, y, 640, 1)
  for (let i = 0; i < 45; i++) stone(c, noise(i + 20) * 640, 273 + noise(i + 85) * 87, 12 + noise(i) * 23, 8)
  bricks(c, 321, 98, 237, 169, ['#26333d', '#44545c', '#697774'])
  bricks(c, 377, 29, 124, 72)
  rect(c, '#89908a', 313, 92, 251, 5)
  rect(c, '#51636a', 313, 97, 251, 9)
  rect(c, '#23323d', 356, 158, 163, 105)
  rect(c, '#101f2b', 366, 167, 143, 93)
  // Cold charcoal until the player starts the furnace.
  for (let i = 0; i < 18; i++) rect(c, i % 3 ? '#1c2b32' : '#2b3c42', 372 + i * 7, 251 + i % 2 * 3, 8, 6)
  rect(c, '#466368', 353, 157, 169, 4)
  rect(c, '#88a398', 355, 261, 164, 4)
  rect(c, '#2a3c47', 347, 265, 181, 13)
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    const x = 406 + col * 26, y = 116 + row * 12
    rect(c, '#1d333e', x, y, 14, 8)
    rect(c, '#618b83', x + 3, y + 2, 8, 1)
    rect(c, '#a1c8b1', x + 7, y + 3, 2, 3)
  }
  for (const x of [300, 575]) {
    for (let y = 0; y < 97; y += 9) { rect(c, '#718180', x, y, 4, 6); rect(c, '#1a2a35', x + 1, y + 1, 2, 4) }
    lantern(c, x, 97, true)
  }
  // Workbench, tongs, hammer, metal stock, and a foreground anvil.
  rect(c, '#745c48', 531, 289, 96, 7)
  rect(c, '#a48d64', 528, 286, 103, 3)
  for (const x of [540, 611]) rect(c, '#4a4039', x, 296, 8, 64)
  for (let i = 0; i < 4; i++) { rect(c, '#667d83', 555 + i * 12, 277 - i % 2 * 6, 16, 7); rect(c, '#afc2b6', 555 + i * 12, 277 - i % 2 * 6, 16, 2) }
  c.save()
  c.translate(65, 0)
  crate(c, 297, 306, 58, 54)
  poly(c, '#172631', [[279, 281], [359, 281], [376, 286], [363, 293], [345, 294], [339, 308], [352, 311], [352, 317], [302, 317], [302, 312], [315, 307], [309, 295], [289, 292]])
  rect(c, '#8b9a9b', 280, 280, 80, 3)
  rect(c, '#53666f', 303, 285, 42, 6)
  c.restore()
  for (const [x, y, h] of [[604, 265, 12], [617, 264, 17], [240, 274, 19]]) crystal(c, x, y, h)
}
// Keep the original small side-view sprite aligned with its work surface.
function workshopSteve(c: Ctx, x: number, feet: number, facing: 1 | -1, hand: Point) {
  c.save()
  c.translate(x, feet)
  c.scale(facing, 1)
  rect(c, '#28232d', -14, -3, 29, 4)
  rect(c, '#494378', -9, -27, 9, 26)
  rect(c, '#39365f', 1, -27, 9, 26)
  rect(c, '#555084', -8, -25, 2, 13)
  rect(c, '#45416f', 2, -13, 3, 9)
  rect(c, '#35303d', -9, -4, 12, 4)
  rect(c, '#292735', 2, -4, 12, 4)
  rect(c, '#286e79', -12, -54, 23, 28)
  rect(c, '#39969a', -2, -54, 13, 26)
  rect(c, '#1c596b', -12, -51, 6, 22)
  rect(c, '#33888f', 0, -40, 2, 11)
  rect(c, '#47a0a0', 2, -52, 5, 2)
  rect(c, '#246573', -14, -51, 7, 11)
  rect(c, '#9f7054', -14, -40, 6, 15)
  rect(c, '#b48461', -13, -38, 2, 10)
  rect(c, '#a27253', -3, -59, 8, 7)
  rect(c, '#b17d58', -10, -78, 21, 22)
  rect(c, '#cd9b70', -3, -72, 14, 13)
  rect(c, '#85513b', -10, -73, 7, 16)
  rect(c, '#382a26', -11, -80, 23, 7)
  rect(c, '#4d3529', -11, -75, 8, 11)
  rect(c, '#5d402e', -8, -78, 5, 2)
  rect(c, '#493127', 4, -79, 4, 2)
  rect(c, '#e1d6b8', 4, -69, 6, 3)
  rect(c, '#59648a', 8, -68, 2, 2)
  rect(c, '#b8845c', 9, -64, 4, 3)
  rect(c, '#6b4835', 1, -60, 10, 4)
  const hx = (hand[0] - x) * facing, hy = hand[1] - feet
  const elbow: Point = [Math.round((4 + hx) / 2), Math.round((-48 + hy) / 2 + 4)]
  pixelLine(c, '#329397', [4, -48], elbow, 6)
  pixelLine(c, '#b48260', elbow, [hx, hy], 5)
  pixelLine(c, '#ce9c73', elbow, [hx, hy], 2)
  rect(c, '#c8956a', hx, hy, 5, 5)
  c.restore()
}

// Two deliberate hammer blows; the impact times also drive the sparks.
const FORGE_IMPACTS = [1.12, 1.92]
function forgeSteve(c: Ctx, seconds: number | null) {
  const rest = [439, 292, 431, 310]
  const raised = [447, 252, 449, 232]
  const strike = [435, 269, 419, 274]
  const poses = [
    { at: 0, points: rest }, { at: .35, points: rest },
    { at: .9, points: raised }, { at: FORGE_IMPACTS[0], points: strike },
    { at: 1.24, points: strike }, { at: 1.7, points: raised },
    { at: FORGE_IMPACTS[1], points: strike }, { at: 2.05, points: strike },
    { at: 2.4, points: rest },
  ]
  const t = seconds ?? 0
  const next = poses.findIndex(pose => pose.at > t)
  const end = poses[next < 0 ? poses.length - 1 : next]
  const start = poses[Math.max(0, next < 0 ? poses.length - 1 : next - 1)]
  const progress = end.at === start.at ? 1 : (t - start.at) / (end.at - start.at)
  const [hx, hy, hammerX, hammerY] = start.points.map((value, i) => Math.round(value + (end.points[i] - value) * progress))

  workshopSteve(c, 453, 331, -1, [hx + 4, hy])
  pixelLine(c, '#694c37', [hx + 4, hy + 4], [hammerX, hammerY], 3)
  pixelLine(c, '#aa8350', [hx + 4, hy + 3], [hammerX, hammerY], 1)
  rect(c, '#1a2a32', hammerX - 7, hammerY - 4, 15, 9)
  rect(c, '#788c8e', hammerX - 7, hammerY - 4, 15, 3)
  rect(c, '#4b636d', hammerX - 6, hammerY - 1, 13, 5)
  rect(c, '#a4b5ad', hammerX - 7, hammerY - 3, 3, 5)
}

function forgeFire(c: Ctx, seconds: number) {
  const growth = Math.min(1, Math.max(0, (seconds - .08) / .45))
  if (!growth) return
  const frame = Math.floor(seconds * 9)
  const colors = ['#245963', '#32818a', '#56b0af', '#90d6c2', '#d5efcf']
  // Every flame cell is a square. Uneven shelves and gaps replace tapered tips.
  for (let col = 0; col < 26; col++) {
    const height = Math.round(growth * (5 + noise(Math.floor(col / 2) + 104) * 7 + Math.sin(frame * .7 + col * 1.2) * 2))
    for (let row = 0; row < height; row++) {
      const patch = noise(col * 43 + row * 7 + frame * 3)
      if (row > 3 && row > height - 3 && patch < .2) continue
      const heat = Math.min(4, Math.max(0, Math.floor(4 - row / Math.max(1, height) * 4 + patch * 1.5)))
      rect(c, colors[heat], 373 + col * 5, 254 - row * 5, 5, 5)
    }
  }
  rect(c, '#22343e', 366, 258, 143, 3)
}

export function animateFurnaceEntry(c: Ctx, seconds: number) {
  const t = Math.max(0, Math.min(FURNACE_ENTRY_MS / 1000, seconds))
  forgeFire(c, t)
  // A small billet sits exactly where the hammer meets the anvil face.
  rect(c, '#598f91', 410, 277, 18, 3)
  forgeSteve(c, t)
  for (const hit of FORGE_IMPACTS) {
    const age = t - hit
    if (age < 0 || age > .42) continue
    c.save()
    c.globalAlpha = 1 - age / .42
    for (let i = 0; i < 15; i++) {
      const speed = 25 + noise(i + 10) * 65
      const vx = (noise(i + 30) - .5) * 150
      const x = 419 + vx * age
      const y = 277 - speed * age + 125 * age * age
      rect(c, i % 3 ? '#edc477' : '#fff0b4', x, y, i % 4 ? 2 : 3, 2)
    }
    c.restore()
  }
}
function brewingSteve(c: Ctx, seconds: number | null) {
  const t = Math.min(NETHER_ENTRY_MS / 1000, seconds ?? 0)
  const ramp = (start: number, duration: number) => Math.max(0, Math.min(1, (t - start) / duration))
  const reach = ramp(.25, .55)
  const stirring = t >= 1.2 && t < 2.2
  const finish = ramp(2.2, .3)
  const angle = (t - 1.2) * Math.PI * 5
  let hand: Point = [419 + reach * 18, 268 - reach * 39]
  if (stirring) hand = [438 + Math.cos(angle) * 3, 231 + Math.sin(angle)]
  if (t >= 2.2) hand = [438 - finish * 9, 231 - finish * 9]
  hand = hand.map(Math.round) as Point

  // A small mixing bowl on the existing worktop, beside the brewing stand.
  rect(c, '#242b33', 431, 239, 24, 11)
  rect(c, '#58646a', 430, 236, 26, 4)
  rect(c, '#90a19b', 431, 236, 24, 1)
  rect(c, t >= 1.05 ? '#b77fc1' : '#699b96', 434, 237, 18, 3)
  rect(c, '#36444c', 433, 247, 20, 3)
  rect(c, '#718183', 433, 241, 3, 5)

  workshopSteve(c, 411, 297, 1, hand)
  if (seconds !== null && t >= .4 && t < .95) {
    rect(c, '#9a493b', hand[0] + 2, hand[1] - 4, 6, 5)
    rect(c, '#df9560', hand[0] + 3, hand[1] - 4, 3, 2)
  }
  if (t >= .95 && t < 1.2) {
    const drop = ramp(.95, .25)
    for (let i = 0; i < 4; i++) rect(c, i % 2 ? '#d48762' : '#9d4f45', 439 + i % 2 * 3, 232 + drop * 4 + i, 2, 2)
  }
  if (stirring) {
    pixelLine(c, '#785137', hand, [442 + Math.cos(angle) * 4, 239], 2)
    rect(c, '#dfb5d7', 438 + Math.cos(angle) * 3, 238, 6, 1)
  }
  if (t >= 1.05) {
    for (let i = 0; i < 5; i++) {
      const phase = ((t - 1.05) * 1.5 + i * .21) % 1
      c.globalAlpha = (1 - phase) * .7
      rect(c, i % 2 ? '#e4bfdf' : '#b88ac6', 436 + noise(i + 13) * 13, 236 - phase * 15, 2, 2)
    }
    c.globalAlpha = 1
  }
  if (t >= 2.2) {
    // Present the finished potion before the game opens.
    const bx = hand[0] + 3, by = hand[1] + 3
    rect(c, '#a2b1ac', bx + 2, by, 4, 5)
    rect(c, '#8d6540', bx + 1, by - 2, 6, 3)
    rect(c, '#c2bfca', bx, by + 5, 9, 12)
    rect(c, '#a66db7', bx + 1, by + 8, 7, 8)
    rect(c, '#f2d7e5', bx + 1, by + 6, 2, 5)
  }
}

function nether(c: Ctx) {
  bands(c, ['#261e30', '#482a39', '#683741', '#88473f', '#a25c44'])
  for (let i = 0; i < 23; i++) {
    const x = i * 31 - 10, y = noise(i + 61) * 60, h = 43 + noise(i + 15) * 91
    rect(c, '#342537', x, y, 24, h)
    rect(c, '#4e303d', x + 2, y, 4, h)
  }
  poly(c, '#63333b', [[0, 225], [0, 173], [73, 162], [132, 195], [219, 168], [310, 187], [394, 160], [485, 188], [640, 147], [640, 360], [0, 360]])
  poly(c, '#d07847', [[0, 283], [110, 251], [166, 253], [245, 218], [321, 212], [348, 221], [298, 253], [277, 290], [220, 310], [190, 360], [0, 360]])
  poly(c, '#f0ae62', [[0, 301], [122, 265], [174, 265], [264, 227], [322, 222], [281, 249], [257, 285], [199, 307], [168, 360], [0, 360]])
  for (const [x, y, w] of [[133, 78, 14], [249, 42, 18], [517, 63, 12]]) {
    rect(c, '#a74c38', x - 4, y, w + 8, 160)
    rect(c, '#e17f45', x, y, w, 160)
    rect(c, '#efb261', x + 3, y, 3, 160)
  }
  // Distant fortress bridge in front of the falls.
  bricks(c, 174, 173, 372, 19, ['#352337', '#4c2d3c', '#774248'])
  for (const x of [187, 268, 350, 432, 521]) bricks(c, x, 192, 12, 56, ['#352337', '#4c2d3c', '#774248'])
  for (let x = 179; x < 543; x += 18) rect(c, '#42273a', x, 164, 9, 9)
  poly(c, '#362c3a', [[340, 286], [386, 235], [566, 225], [640, 252], [640, 360], [362, 360]])
  poly(c, '#704943', [[340, 283], [387, 232], [567, 222], [640, 249], [640, 290], [365, 312]])
  bricks(c, 365, 312, 275, 48, ['#352936', '#4f3540', '#704849'])
  for (const x of [388, 566]) { rect(c, '#422e38', x, 133, 11, 128); rect(c, '#a27350', x + 2, 133, 3, 128) }
  poly(c, '#51313f', [[369, 140], [408, 96], [551, 96], [596, 139]])
  for (let y = 104; y < 139; y += 7) rect(c, '#875046', 405 - (y - 104) * .8, y, 149 + (y - 104) * 1.7, 2)
  rect(c, '#a46e50', 372, 139, 221, 3)
  rect(c, '#b58e60', 419, 252, 131, 6)
  rect(c, '#503c3b', 425, 258, 119, 35)
  rect(c, '#765047', 428, 259, 112, 4)
  rect(c, '#b7a15b', 480, 211, 4, 34)
  rect(c, '#dac880', 469, 220, 27, 3)
  rect(c, '#4d5150', 461, 245, 43, 5)
  for (const [x, y, color] of [[454, 230, '#be7b9d'], [478, 231, '#82c5ac'], [503, 228, '#baa1ce']] as const) {
    rect(c, '#b3a78d', x + 2, y - 8, 4, 7)
    rect(c, '#654139', x + 1, y - 10, 6, 3)
    rect(c, color, x, y, 9, 12)
    rect(c, '#ece0bd', x + 2, y + 1, 2, 6)
  }
  for (const [x, y, h] of [[57, 243, 56], [100, 243, 34], [601, 300, 49], [625, 311, 69]]) {
    rect(c, '#86534e', x, y - h, 5, h)
    rect(c, '#bf8370', x, y - h, 2, h)
    poly(c, '#87394c', [[x - h * .4, y - h], [x - h * .3, y - h - 12], [x + h * .3, y - h - 12], [x + h * .5, y - h]])
    specks(c, ['#bf6866', '#e4a07a'], x - h * .27, y - h - 9, h * .6, 7, 10, x)
  }
  lantern(c, 568, 161)
  crate(c, 577, 303, 28, 32)
}
function island(c: Ctx, x: number, y: number, w: number, h: number) {
  poly(c, '#554963', [[x, y], [x + w, y], [x + w * .88, y + h * .3], [x + w * .68, y + h], [x + w * .44, y + h * .67], [x + w * .21, y + h * .48]])
  poly(c, '#8d8390', [[x, y], [x + w * .16, y - 11], [x + w * .71, y - 16], [x + w, y], [x + w * .77, y + 7], [x + w * .15, y + 6]])
  rect(c, '#bbadac', x + w * .21, y - 11, w * .47, 2)
  for (let i = 0; i < w / 9; i++) rect(c, '#716478', x + w * .12 + i * 7, y + 9, 3, noise(x + i) * h * .29)
}
const END_PILLARS = [[391, 291, 15, 87], [463, 296, 22, 143], [551, 301, 17, 118], [612, 306, 12, 74]] as const

function end(c: Ctx) {
  bands(c, ['#151f37', '#222a46', '#34364f', '#51455d', '#736078', '#9a7e91'])
  for (let i = 0; i < 150; i++) rect(c, i % 7 ? '#81829d' : '#d8bcbc', noise(i + 84) * 640, noise(i + 276) * 208, i % 9 ? 1 : 2, 1)
  rect(c, '#c7b4b7', 477, 45, 32, 32)
  rect(c, '#a694a9', 480, 63, 13, 10)
  rect(c, '#d5c5c0', 489, 46, 18, 16)
  for (const [x, y, w, h] of [[38, 183, 98, 39], [210, 174, 74, 24], [361, 159, 66, 22], [539, 179, 104, 37], [262, 245, 84, 51]]) island(c, x, y, w, h)
  island(c, 330, 308, 335, 105)
  for (const [x, y, w, h] of END_PILLARS) {
    rect(c, '#25263e', x, y - h, w, h)
    rect(c, '#43405a', x + w * .6, y - h, w * .4, h)
    rect(c, '#786879', x, y - h, w, 2)
    specks(c, ['#3a3651', '#4b415c'], x + 1, y - h + 3, w - 2, h - 3, 28, x)
  }
  for (const [x, y] of [[359, 317], [416, 329], [589, 330], [620, 333]]) {
    rect(c, '#574861', x, y - 23, 5, 23)
    rect(c, '#8d738b', x + 1, y - 23, 1, 23)
    rect(c, '#574861', x - 9, y - 19, 12, 4)
    rect(c, '#574861', x - 9, y - 30, 4, 12)
    rect(c, '#ba9aad', x - 10, y - 33, 6, 4)
    rect(c, '#574861', x + 4, y - 15, 12, 4)
    rect(c, '#8d738b', x + 12, y - 24, 4, 10)
  }
}

export const WORLD_ART: Record<WorldId, (ctx: Ctx, flags?: WorldFlags) => void> = { fishing: lake, cave: mine, 'silent-steps': passage, furnace: forge, nether, flight: end }

function fire(c: Ctx, x: number, y: number, w: number, h: number, t: number, soul = false) {
  const colors = soul ? ['#29666e', '#418f90', '#80c5b4', '#cef1cd'] : ['#8f4539', '#cc7444', '#eab565', '#f9dfa0']
  const cell = Math.max(2, Math.min(5, Math.floor(w / 8)))
  const frame = Math.floor(t * 8)
  for (let col = 0; col < Math.ceil(w / cell); col++) {
    const rows = Math.max(2, Math.round(h / cell * (.45 + noise(Math.floor(col / 2) + 42) * .4 + Math.sin(frame * .7 + col) * .12)))
    for (let row = 0; row < rows; row++) {
      const patch = noise(col * 17 + row * 11 + frame)
      if (row === rows - 1 && patch < .15) continue
      const heat = Math.min(3, Math.max(0, Math.floor(3 - row / rows * 3 + patch)))
      rect(c, colors[heat], x + col * cell, y - (row + 1) * cell, Math.min(cell, w - col * cell), cell)
    }
  }
}
function sparks(c: Ctx, x: number, y: number, w: number, h: number, t: number, color: string, count = 24) {
  for (let i = 0; i < count; i++) {
    const phase = (t * .19 + noise(i + 18)) % 1
    c.globalAlpha = Math.sin(phase * Math.PI) * .8
    rect(c, color, x + noise(i + 5) * w + Math.sin(t + i) * 3, y - phase * h, i % 5 ? 1 : 2, i % 3 ? 1 : 2)
  }
  c.globalAlpha = 1
}
// Use exactly the minigame's paths, palette and two wing poses.
function compileDragonPaths(paths: typeof DRAGON_BODY | typeof DRAGON_WING) {
  return paths.map(({ fill, d }) => ({ fill, path: new Path2D(d) }))
}

let dragonBody: ReturnType<typeof compileDragonPaths> | undefined
let dragonWing: ReturnType<typeof compileDragonPaths> | undefined

function dragon(c: Ctx, t: number, x: number, y: number, facing: -1 | 1) {
  dragonBody ??= compileDragonPaths(DRAGON_BODY)
  dragonWing ??= compileDragonPaths(DRAGON_WING)
  c.save()
  c.translate(Math.round(x), Math.round(y))
  // Keep the dragon in the distance above the island's pillars.
  const scale = .7
  c.scale(facing * scale, scale)
  for (const { fill, path } of dragonBody) {
    c.fillStyle = fill
    c.fill(path)
  }
  if (Math.floor(t * 4) % 2 === 1) {
    c.translate(0, 2)
    c.scale(1, -.56)
  }
  for (const { fill, path } of dragonWing) {
    c.fillStyle = fill
    c.fill(path)
  }
  c.restore()
}

function endCrystal(c: Ctx, x: number, y: number, t: number, reveal: number) {
  const float = Math.round(Math.sin(t * 2) * 2)
  const cy = y - 12 + float
  c.save()
  c.globalAlpha = reveal
  rect(c, '#302737', x - 9, y, 18, 3)
  rect(c, '#8d7b95', x - 7, y, 14, 1)
  c.globalAlpha = reveal * .12
  rect(c, '#c25dff', x - 13, cy - 12, 26, 24)
  c.globalAlpha = reveal
  const width = 6 + Math.abs(Math.sin(t * 1.6)) * 3
  const cage: Point[] = [[x, cy - 11], [x + width, cy], [x, cy + 11], [x - width, cy]]
  for (let i = 0; i < 4; i++) pixelLine(c, i < 2 ? '#f5d4f5' : '#8c729c', cage[i], cage[(i + 1) % 4])
  rect(c, '#803387', x - 4, cy - 5, 8, 10)
  rect(c, '#dd6cce', x - 3, cy - 4, 6, 7)
  rect(c, '#ffe0f4', x - 2, cy - 3, 3, 3)
  c.restore()
}

// Crystals call into the sky; the dragon descends through the returning light.
// Pure drawing, so cancelling or replaying an entrance never changes progress.
export function animateFlightEntry(c: Ctx, seconds: number, skyTop = 0) {
  const t = Math.max(0, Math.min(FLIGHT_ENTRY_MS / 1000, seconds))
  const ramp = (start: number, duration: number) => Math.max(0, Math.min(1, (t - start) / duration))
  const cx = 453, cy = 95
  const charge = ramp(2.05, .85) * (1 - ramp(3.65, .65))
  c.save()
  END_PILLARS.forEach(([x, y, w, h], i) => {
    const reveal = ramp(.25 + i * .5, .3)
    if (reveal === 0) return
    const px = x + w / 2, py = y - h - 3
    endCrystal(c, px, py, t + i, reveal)
    if (charge > 0) {
      const source: Point = [px, py - 12 + Math.round(Math.sin((t + i) * 2) * 2)]
      const reach = ramp(2.05, .75)
      const target: Point = [source[0] + (cx - source[0]) * reach, source[1] + (skyTop - 12 - source[1]) * reach]
      c.globalAlpha = charge * .12
      pixelLine(c, '#bd66ee', source, target, 6)
      c.globalAlpha = charge * .6
      pixelLine(c, '#ca8aee', source, target, 2)
      c.globalAlpha = charge
      pixelLine(c, '#ffe3ff', source, target)
      for (let p = 0; p < 5; p++) {
        const flow = ((t - 2.05) * .8 + p / 5) % 1
        rect(c, '#fff0ff', source[0] + (target[0] - source[0]) * flow, source[1] + (target[1] - source[1]) * flow, 2, 2)
      }
      c.globalAlpha = 1
    }
  })
  const skyLight = ramp(2.65, .55) * (1 - ramp(5.6, .7))
  if (skyLight > 0) {
    // Broad, stepped light at the top edge makes the source feel overhead.
    // skyTop includes the extra sky in the phone camera, not just logical y=0.
    for (let layer = 0; layer < 4; layer++) {
      c.globalAlpha = skyLight * (.035 + layer * .025)
      rect(c, '#d9baff', cx - 60 + layer * 12, skyTop, 120 - layer * 24, 36 - layer * 7)
    }
    const reach = ramp(2.9, 1.2)
    const bottom = skyTop + (cy + 25 - skyTop) * reach
    c.globalAlpha = skyLight * .07
    poly(c, '#c58cff', [[cx - 20, skyTop], [cx + 20, skyTop], [cx + 42, bottom], [cx - 42, bottom]])
    c.globalAlpha = skyLight * .13
    rect(c, '#e3c5ff', cx - 5, skyTop, 10, bottom - skyTop)
    c.globalAlpha = skyLight * .24
    rect(c, '#fff1ff', cx - 1, skyTop, 2, bottom - skyTop)
    for (let i = 0; i < 24; i++) {
      const fall = ((t - 2.65) * .5 + noise(i + 72)) % 1
      c.globalAlpha = skyLight * Math.sin(fall * Math.PI) * .7
      rect(c, i % 3 ? '#d0a1fa' : '#ffe8ff', cx - 28 + noise(i + 29) * 56, skyTop + fall * (bottom - skyTop), 2, i % 3 ? 2 : 4)
    }
  }
  if (t >= 3.25) {
    const descent = ramp(3.25, 2.5)
    const glide = 1 - Math.pow(1 - descent, 3)
    const travel = ramp(5.9, 4.1) * Math.PI * 2
    const x = cx - 24 * (1 - glide) + Math.sin(travel) * 55
    const y = skyTop - 65 + (cy - skyTop + 65) * glide + Math.sin(travel * 2) * 3
    // Enter from above the viewport at full opacity; never materialize midair.
    // Keep the side profile for both the descent and the left/right flight.
    const facing = Math.cos(travel) >= 0 ? 1 : -1
    c.globalAlpha = 1
    dragon(c, t, x, y, facing)
  }
  c.restore()
}
// The passage cinematic is timed to the audio files in /public/audio:
// sculk_clicking1.ogg lights the sensors, then emerge.ogg carries the Warden.
export const PASSAGE_SCULK_MS = 1300
export const PASSAGE_EMERGE_MS = 8500
// Both sounds play end to end, then the veil fades over the last second.
export const PASSAGE_ENTRY_MS = PASSAGE_SCULK_MS + PASSAGE_EMERGE_MS + 200

// Sensors pulse for the length of the sculk click, then the Warden digs out.
// Hands grip during the rumble, and the head breaches on the roar (~3.3s in).
export function animatePassageEntry(c: Ctx, seconds: number) {
  const t = Math.min(PASSAGE_ENTRY_MS / 1000, Math.max(0, seconds))
  const emergeAt = PASSAGE_SCULK_MS / 1000
  const ramp = (start: number, duration: number) => Math.max(0, Math.min(1, (t - start) / duration))
  c.save()
  c.globalAlpha = .4 * ramp(0, .45)
  rect(c, '#02090e', 0, 0, WORLD_WIDTH, WORLD_HEIGHT)

  // The wave finishes while the click still rings, then settles to a low glow.
  const sensorDim = 1 - .65 * ramp(emergeAt, .5)
  PASSAGE_SENSORS.forEach(([x, y], i) => {
    const glow = ramp(.08 + i * .11, .34) * sensorDim
    // Stepped pools of light keep the glow on the pixel grid, without blur.
    c.globalAlpha = glow * .09
    rect(c, '#58e7d3', x - 24, y - 18, 48, 27)
    c.globalAlpha = glow * .17
    rect(c, '#58e7d3', x - 16, y - 12, 32, 19)
    c.globalAlpha = glow
    pixelLine(c, '#63cfc6', [x - 7, y - 3], [x - 12, y - 19], 2)
    pixelLine(c, '#63cfc6', [x + 7, y - 3], [x + 12, y - 19], 2)
    rect(c, '#c4ffe7', x - 12, y - 20, 3, 4)
    rect(c, '#c4ffe7', x + 11, y - 20, 3, 4)
    rect(c, '#a7ffde', x - 4, y - 3, 8, 4)
    rect(c, '#379b9b', x - 8, y + 2, 16, 2)
  })

  const wake = ramp(emergeAt, .45)
  // Digging rumble: palms climb slowly, then lock onto the near edge.
  const handRise = ramp(emergeAt + .2, 1.5)
  const grip = ramp(emergeAt + 1.4, .25)
  // The roar lands around 4.6s absolute, so the head breaches exactly there.
  const peek = ramp(emergeAt + 3.15, .9)
  const quake = ramp(emergeAt + 3.1, .2) * (1 - ramp(emergeAt + 4.3, .5))
  const x = 434, ground = 302
  if (wake > 0) {
    c.globalAlpha = wake
    poly(c, '#030b10', [[x - 48, ground - 2], [x - 32, ground - 7], [x + 30, ground - 7], [x + 48, ground], [x + 28, ground + 7], [x - 29, ground + 7]])
    for (const side of [-1, 1]) {
      pixelLine(c, '#2d625f', [x + side * 30, ground], [x + side * 49, ground + 5], 1)
      pixelLine(c, '#224443', [x + side * 49, ground + 5], [x + side * 57, ground + 2], 1)
    }
  }
  if (peek > 0) {
    c.save()
    c.globalAlpha = 1
    c.beginPath()
    c.rect(x - 55, 0, 110, ground)
    c.clip()
    // No torso or full-body reveal: the lower jaw remains below the lip.
    const eased = peek * peek * (3 - 2 * peek)
    const shake = Math.round(Math.sin(t * 52) * 1.5 * quake)
    c.translate(x + shake, Math.round(ground + 49 * (1 - eased)))
    rect(c, '#081b23', -24, -29, 48, 34)
    rect(c, '#25424a', -24, -29, 48, 5)
    rect(c, '#16313a', -21, -24, 41, 15)
    rect(c, '#315058', 20, -24, 4, 24)
    rect(c, '#07151d', -19, -9, 38, 11)
    rect(c, '#4e6564', -16, -6, 32, 3)
    rect(c, '#030b12', -14, -3, 28, 7)
    for (const side of [-1, 1]) {
      pixelLine(c, '#28585d', [side * 22, -17], [side * 34, -23], 4)
      pixelLine(c, '#508880', [side * 34, -23], [side * 39, -37], 3)
      pixelLine(c, '#5c8f83', [side * 37, -31], [side * 44, -35], 2)
      rect(c, '#9cbfa9', side * 39, -40, 3, 4)
    }
    c.restore()
  }
  if (wake > 0) {
    c.globalAlpha = wake
    poly(c, '#163037', [[x - 47, ground], [x - 30, ground - 2], [x - 17, ground + 2], [x + 12, ground], [x + 31, ground - 2], [x + 47, ground + 1], [x + 26, ground + 7], [x - 28, ground + 7]])
    rect(c, '#31534f', x - 28, ground + 2, 13, 2)
    rect(c, '#284c4c', x + 17, ground + 1, 12, 2)
  }
  if (handRise > 0) {
    // Each palm rises vertically, then folds its fingers over the near edge.
    // Once planted, the hands stay put through the rest of the emerge sound.
    for (const side of [-1, 1]) {
      c.save()
      c.globalAlpha = 1
      c.beginPath()
      c.rect(x - 60, 0, 120, ground + 7)
      c.clip()
      const lift = 1 - Math.pow(1 - handRise, 3)
      const hy = Math.round(ground + 32 * (1 - lift) + grip * 7)
      c.translate(x + side * 36, hy)
      rect(c, '#0b232c', -10, -16, 21, 22)
      rect(c, '#23464e', -10, -17, 21, 5)
      rect(c, '#31575b', side < 0 ? -10 : 7, -12, 4, 14)
      for (let finger = 0; finger < 3; finger++) {
        const fx = -8 + finger * 6
        const tip = -25 + (finger === 1 ? 0 : 3) + grip * 8
        rect(c, '#284e55', fx, tip, 5, 15)
        rect(c, '#70938a', fx, tip, 5, 3)
        if (grip > 0) {
          rect(c, '#102c34', fx, -2, 5, 7 * grip)
          rect(c, '#577b74', fx, 3 * grip, 5, 2)
        }
      }
      rect(c, '#1c3d45', side < 0 ? 9 : -14, -10, 5, 11)
      rect(c, '#456a67', -5, -10, 3, 3)
      rect(c, '#305e5c', 3, -7, 3, 2)
      c.restore()
    }
  }
  const dust = ramp(emergeAt + 3, .5) * (1 - ramp(emergeAt + 4.8, .9))
  if (dust > 0) {
    c.globalAlpha = dust * .55
    for (let i = 0; i < 10; i++) {
      rect(c, '#3d6b66', x - 54 + noise(i + 61) * 108, ground - 10 + noise(i + 71) * 24, 2, 1)
    }
  }
  c.restore()
}

export function animateWorld(c: Ctx, id: WorldId, t: number, flags: WorldFlags, entrySeconds: number | null = null) {
  if (id === 'fishing') {
    const phase = flags.timePhase ?? getTimePhase(), p = LAKE_PALETTES[phase]
    c.save()
    c.beginPath()
    const water: Point[] = [[138, 161], [640, 155], ...LAKE_BANK.slice(1), [125, 360], [73, 293], [32, 271], [0, 280], [0, 194], [103, 198]]
    water.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
    c.closePath()
    c.clip()
    // Exclude the cached pier from the water layer; its planks stay dry.
    c.beginPath()
    c.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
    DOCK_CORNERS.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
    c.closePath()
    c.clip('evenodd')
    c.globalAlpha = phase === 'night' ? .2 : .36
    for (let i = 0; i < 100; i++) {
      const x = noise(i + 31) * 510 + Math.sin(t * .6 + i) * 5, y = 165 + noise(i + 80) * 189
      rect(c, i % 3 ? p.ripple : p.light, x, y, 2 + noise(i) * 13, 1)
    }
    for (let i = 0; i < 28; i++) rect(c, p.light, 426 + Math.sin(t * .7 + i) * (4 + i * .5), 167 + i * 3, 4 + i * .5, 1)
    c.restore()
    fishingSteve(c, t, phase, Boolean(flags.hasWardenRod), entrySeconds)
    if (phase === 'night' || phase === 'dusk') sparks(c, 10, 320, 100, 58, t * .35, '#ccd6a1', 9)
  } else if (id === 'cave') {
    for (const [x, y] of [[324, 92], [511, 126], [465, 158]]) {
      c.globalAlpha = .3 + Math.sin(t * 4 + x) * .15
      rect(c, '#ffe4a4', x, y + 3, 5, 7)
    }
    c.globalAlpha = 1
    for (let i = 0; i < 4; i++) {
      const y = 83 + ((t * 21 + i * 49) % 170), x = 166 + i * 12
      rect(c, '#78a5ac', x, y, 1, 3)
    }
    sparks(c, 250, 281, 310, 200, t * .3, '#b3af90', 19)
    c.globalAlpha = .45 + Math.sin(t * 2) * .3
    rect(c, '#d6f1da', 199, 163, 5, 1)
    rect(c, '#d6f1da', 201, 161, 1, 5)
    c.globalAlpha = 1
  } else if (id === 'silent-steps') {
    for (let i = 0; i < 70; i++) {
      const x = noise(i + 35) * 640, y = 245 + noise(i + 38) * 115
      if (Math.abs(x - 414) < 95) continue
      c.globalAlpha = .15 + Math.max(0, Math.sin(t * 1.3 - i * .3)) * .65
      rect(c, '#78c8b8', x, y, 2, 1)
    }
    c.globalAlpha = 1
    sparks(c, 366, 232, 174, 126, t * .4, '#80c8bc', 20)
    for (let i = 0; i < 20; i++) rect(c, '#254752', (i * 41 + t * 2) % 330, 263 + noise(i) * 90, 8, 1)
  } else if (id === 'furnace') {
    forgeSteve(c, null)
  } else if (id === 'nether') {
    // Each ripple is clipped to the river's geometry; falls flow downward.
    c.save()
    c.beginPath()
    const river: Point[] = [[0, 283], [110, 251], [166, 253], [245, 218], [321, 212], [348, 221], [298, 253], [277, 290], [220, 310], [190, 360], [0, 360]]
    river.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
    c.closePath()
    c.clip()
    for (let i = 0; i < 95; i++) rect(c, i % 4 ? '#f4c27a' : '#ad573e', (noise(i + 28) * 350 + t * 3) % 350, 217 + noise(i + 58) * 143, 4 + noise(i) * 12, 1)
    c.restore()
    for (const [x, y, w] of [[133, 78, 14], [249, 42, 18], [517, 63, 12]]) for (let i = 0; i < 11; i++) {
      const yy = y + ((t * 18 + i * 17) % 160)
      if (x > 174 && yy > 162 && yy < 195) continue
      rect(c, '#f3b764', x + 2 + i % 3 * 3, yy, w / 3, 2)
    }
    fire(c, 477, 289, 16, 17, t, flags.soulFlame)
    brewingSteve(c, entrySeconds)
    sparks(c, 75, 277, 480, 196, t * .6, '#ebb173', 26)
    for (let i = 0; i < 3; i++) rect(c, '#d1b2ca', 455 + i * 24, 225 - (t * 5 + i * 3) % 13, 1, 1)
  } else {
    for (let i = 0; i < 22; i++) {
      c.globalAlpha = .3 + Math.sin(t * .9 + i) * .25
      rect(c, '#d4bbd0', noise(i + 84) * 640, noise(i + 276) * 208, 2, 1)
    }
    c.globalAlpha = 1
    sparks(c, 383, 294, 249, 200, t * .24, flags.dragonReturns ? '#ebd7a9' : '#bba2c9', 22)
  }
}

export function drawAtlas(c: Ctx, portrait: boolean) {
  const height = portrait ? 660 : 360
  rect(c, '#203b49', 0, 0, 640, height)
  specks(c, ['#2b4b58', '#345b65', '#1b3444'], 0, 0, 640, height, 700, 45)
  const places = portrait
    ? [[120, 92], [360, 92], [120, 302], [360, 302], [120, 512], [360, 512]]
    : [[110, 81], [320, 81], [530, 81], [530, 257], [320, 257], [110, 257]]
  // Hand-dotted travel routes between the six landmarks.
  for (let i = 0; i < places.length - 1; i++) {
    const [x, y] = places[i], [xx, yy] = places[i + 1]
    for (let p = 0; p < 1; p += .04) rect(c, '#a7996c', x + (xx - x) * p, y + (yy - y) * p + Math.sin(p * Math.PI) * 15, 2, 2)
  }
  const palettes = [
    ['#273f37', '#526b49', '#86905c'], ['#353b42', '#586365', '#9c997f'], ['#152c36', '#23454b', '#467872'],
    ['#29323c', '#40565b', '#768d80'], ['#4f2b38', '#83463f', '#b77850'], ['#474054', '#8c8192', '#c3b99f'],
  ]
  places.forEach(([x, y], index) => {
    const [edge, ground, rim] = palettes[index]
    const w = 86
    poly(c, '#172e3d', [[x - w - 9, y - 27], [x - 42, y - 51], [x + 62, y - 42], [x + w + 6, y - 12], [x + w + 10, y + 37], [x + 47, y + 58], [x - 63, y + 53], [x - w - 12, y + 20]])
    poly(c, edge, [[x - w, y - 28], [x - 42, y - 49], [x + 62, y - 40], [x + w, y - 9], [x + w - 4, y + 29], [x + 47, y + 49], [x - 63, y + 44], [x - w, y + 20]])
    poly(c, ground, [[x - w, y - 32], [x - 42, y - 53], [x + 62, y - 44], [x + w, y - 13], [x + w - 4, y + 22], [x + 47, y + 42], [x - 63, y + 37], [x - w, y + 13]])
    rect(c, rim, x - 60, y + 34, 73, 2)
    specks(c, [rim, edge], x - 64, y - 28, 119, 61, 60, index * 123)
    // Broken coastal ledges, rock strata and shallows give each island weight.
    for (let i = 0; i < 18; i++) {
      const xx = x - 62 + i * 7, yy = y + 35 + Math.sin(i * .25) * 7
      rect(c, edge, xx, yy, 5, 5 + noise(i + index * 8) * 5)
      rect(c, rim, xx, yy, 3, 1)
      if (i % 3 === 0) rect(c, '#365c68', xx, yy + 12, 6, 1)
    }
    if (index === 0) {
      poly(c, '#3b7885', [[x - 46, y - 18], [x + 1, y - 28], [x + 52, y - 10], [x + 45, y + 21], [x - 22, y + 27], [x - 54, y + 8]])
      for (let i = 0; i < 9; i++) rect(c, '#80b2ad', x - 40 + noise(i) * 80, y - 12 + noise(i + 8) * 31, 6, 1)
      for (const [dx, dy, h] of [[-65, 6, 38], [-43, -19, 30], [54, -10, 37], [66, 20, 30]]) pine(c, x + dx, y + dy, h)
      for (let i = 0; i < 10; i++) pine(c, x - 67 + i * 14, y - 26 + Math.sin(i) * 4, 12 + noise(i) * 9)
      rect(c, '#8f7350', x - 11, y - 41, 25, 18)
      for (let i = 0; i < 4; i++) rect(c, '#b29761', x - 10, y - 40 + i * 4, 23, 1)
      poly(c, '#594b3e', [[x - 16, y - 42], [x - 3, y - 54], [x + 9, y - 54], [x + 19, y - 42]])
      rect(c, '#e3c98b', x - 6, y - 36, 5, 6)
      rect(c, '#493b32', x + 5, y - 34, 6, 11)
      for (const [dx, dy] of [[-29, 14], [-33, 18], [25, -15]]) { rect(c, '#6c975c', x + dx, y + dy, 5, 2); rect(c, '#d4aaaf', x + dx + 2, y + dy - 2, 1, 2) }
      rect(c, '#b39563', x + 17, y + 7, 32, 5)
      for (let i = 0; i < 5; i++) rect(c, '#65513b', x + 20 + i * 5, y + 7, 1, 5)
      rect(c, '#76593f', x + 15, y + 3, 3, 14)
    } else if (index === 1) {
      poly(c, '#414a50', [[x - 60, y + 18], [x - 29, y - 48], [x - 9, y - 29], [x + 17, y - 56], [x + 61, y + 20]])
      poly(c, '#7b8581', [[x - 29, y - 48], [x - 9, y - 29], [x - 28, y - 22], [x - 39, y - 26]])
      rect(c, '#172733', x - 13, y - 6, 31, 29)
      rect(c, '#ba945d', x - 18, y - 12, 41, 5)
      for (const dx of [-17, 18]) rect(c, '#90704c', x + dx, y - 9, 5, 33)
      for (let i = 0; i < 5; i++) rect(c, '#b0a58a', x - 7, y + 25 + i * 3, 22, 1)
      crystal(c, x + 41, y + 18, 12)
      for (let i = 0; i < 8; i++) stone(c, x - 66 + noise(i + 4) * 125, y + 10 + noise(i + 6) * 18, 5 + noise(i) * 9, 5)
      for (let i = 0; i < 11; i++) rect(c, i % 3 ? '#b59c71' : '#83b8b6', x - 25 + noise(i) * 43, y - 27 + noise(i + 5) * 20, 2, 1)
      rect(c, '#35434b', x - 7, y + 23, 17, 9)
      rect(c, '#9aa49a', x - 9, y + 22, 21, 2)
      for (const dx of [-5, 6]) rect(c, '#20313c', x + dx, y + 31, 3, 3)
    } else if (index === 2 || index === 3) {
      bricks(c, x - 40, y - 34, 80, 53, ['#1d303b', '#37535a', '#5a7776'])
      rect(c, '#101f2c', x - 22, y - 20, 44, 40)
      rect(c, '#80bab0', x - 28, y - 26, 56, 2)
      if (index === 3) { fire(c, x - 17, y + 17, 35, 25, 1, true); rect(c, '#94ae9f', x - 25, y + 18, 50, 3) }
      else { crystal(c, x, y + 13, 14); for (const dx of [-58, 52]) lantern(c, x + dx, y, true) }
      for (let i = 0; i < 4; i++) rect(c, i % 2 ? '#698681' : '#3c575e', x - 28 - i * 4, y + 22 + i * 4, 56 + i * 8, 3)
      for (const dx of [-70, 56]) {
        bricks(c, x + dx, y - 22, 13, 40, ['#253a45', '#3d5861', '#607b7b'])
        rect(c, '#749087', x + dx - 2, y - 23, 17, 2)
      }
      if (index === 3) {
        bricks(c, x - 14, y - 58, 28, 24, ['#253a45', '#3d5861', '#607b7b'])
        rect(c, '#76918c', x + 42, y + 25, 22, 3)
        poly(c, '#233541', [[x + 43, y + 28], [x + 61, y + 28], [x + 56, y + 32], [x + 58, y + 36], [x + 47, y + 36], [x + 49, y + 31]])
      } else {
        specks(c, ['#4c9390', '#77aca1'], x - 65, y + 7, 125, 28, 45, 270)
      }
    } else if (index === 4) {
      poly(c, '#d2874c', [[x - 72, y + 23], [x - 12, y + 4], [x + 17, y - 17], [x + 38, y - 16], [x + 19, y + 14], [x - 44, y + 35]])
      bricks(c, x - 47, y - 25, 84, 21, ['#412b3a', '#663c42', '#a3624e'])
      for (const dx of [-48, 21]) bricks(c, x + dx, y - 41, 18, 57, ['#412b3a', '#663c42', '#a3624e'])
      for (let i = 0; i < 7; i++) rect(c, '#412b3a', x - 46 + i * 12, y - 32, 7, 7)
      for (const [dx, dy] of [[-61, 3], [53, -10], [65, 20]]) {
        rect(c, '#d0906a', x + dx, y + dy - 12, 3, 14)
        rect(c, '#a45452', x + dx - 6, y + dy - 16, 15, 5)
        rect(c, '#cf8872', x + dx - 3, y + dy - 18, 9, 3)
        rect(c, '#ecd09c', x + dx - 2, y + dy - 15, 2, 1)
      }
      for (let i = 0; i < 4; i++) rect(c, i % 2 ? '#e5b270' : '#bf7048', x - 30 + i * 4, y + 32, 4, 15 - i * 2)
    } else {
      for (const [dx, h] of [[-42, 35], [-2, 57], [39, 44]]) {
        rect(c, '#2a2b43', x + dx, y - h, 9, h + 10)
        rect(c, '#504860', x + dx + 6, y - h, 3, h + 10)
        crystal(c, x + dx + 4, y - h - 2, 7, '#cda0c7')
      }
      for (const dx of [-65, -20, 24, 60]) {
        rect(c, '#665771', x + dx, y + 7, 2, 13)
        rect(c, '#a58aab', x + dx - 2, y + 5, 6, 3)
        rect(c, '#665771', x + dx - 4, y + 10, 5, 2)
      }
      rect(c, '#b2a6a8', x - 24, y + 22, 50, 4)
      rect(c, '#6e617a', x - 19, y + 23, 40, 2)
    }
  })
}
export function animateAtlas(c: Ctx, t: number, portrait: boolean) {
  const h = portrait ? 660 : 360
  // Ripples stay in the sea gutters, outside the hand-drawn islands.
  for (let i = 0; i < 40; i++) {
    const x = (i * 53 + t * 3) % (portrait ? 480 : 640)
    const y = portrait ? 161 + i % 3 * 210 : 154 + i % 2 * 176
    c.globalAlpha = .25 + Math.sin(t + i) * .15
    rect(c, '#8bacaa', x, Math.min(h - 4, y + noise(i) * 12), 4 + noise(i) * 7, 1)
  }
  c.globalAlpha = 1
}
