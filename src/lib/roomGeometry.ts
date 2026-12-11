type Point = [number, number, number]
type Color = [number, number, number]
type TexturePattern = (x: number, y: number, base: Color) => number[]
type BoxOptions = { emissive?: number; singleTile?: boolean; shadowOnly?: boolean }

// Front face of the display in world coordinates, shared with the desk camera.
export const LAPTOP_SCREEN = { x: 1.35, y: 2.32, z: -2.35, width: 1.60, height: .95 }
export const LAPTOP_BASE = { x: 1.35, y: 1.71, z: -2.0, width: 1.83, height: .12, depth: 1.03 }

/** Original pixel materials and voxel furniture for the portfolio room. */
export function createRoomGeometry() {
  let seed = 174
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = 128
  const context = atlas.getContext('2d')
  if (!context) throw new Error('Room texture canvas is unavailable')
  const materials: Record<string, number> = {}

  function texture(name: string, base: Color, pattern?: TexturePattern) {
    const index = Object.keys(materials).length
    materials[name] = index
    const originX = index % 8 * 16
    const originY = Math.floor(index / 8) * 16
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const color = pattern ? pattern(x, y, base) : base
        const noise = (random() - .5) * 17
        const channels = color.map(channel => Math.max(0, Math.min(255, Math.round(channel + noise))))
        context!.fillStyle = `rgb(${channels.join(',')})`
        context!.fillRect(originX + x, originY + y, 1, 1)
      }
    }
  }

  const wood: TexturePattern = (x, y, base) => {
    const seam = y % 8 === 0 || (x + (y < 8 ? 0 : 7)) % 16 === 0
    const grain = y % 3 === 1 && x % 7 < 5 ? 13 : 0
    return base.map(channel => channel + (seam ? -36 : grain) + Math.sin(y * 2 + x * .2) * 6)
  }
  const stone: TexturePattern = (x, y, base) => {
    const seam = y % 8 === 0 || (x + Math.floor(y / 8) * 7) % 16 === 0
    return base.map(channel => channel + (seam ? -31 : Math.floor(x / 5) * 4))
  }

  texture('oak', [159, 111, 65], wood)
  texture('timber', [84, 50, 30], wood)
  texture('plaster', [162, 167, 139], (x, y, base) => base.map(c => c - (x === 0 || y === 0 ? 13 : 0)))
  texture('trim', [116, 76, 40], wood)
  texture('stone', [105, 110, 103], stone)
  texture('wool', [234, 227, 203])
  texture('blanket', [49, 102, 89], (x, y, base) => base.map(c => c + (x % 4 === 0 || y % 4 === 0 ? 10 : 0)))
  texture('rug', [132, 56, 38], (x, y, base) => {
    if (x === 1 || x === 14 || y === 1 || y === 14) return [203, 151, 80]
    return x % 4 === 0 && y % 4 === 0 ? [175, 107, 51] : base
  })
  texture('black', [27, 32, 34])
  // Tile 9 is the laptop display, whose emission is controlled by the renderer.
  texture('screen', [22, 36, 38], (x, y, base) => {
    if (y === 2 && x > 1 && x < 14) return [100, 169, 124]
    if (y > 5 && y < 13 && y % 3 === 0 && x > 2 && x < 13 - y % 4) return [64, 114, 88]
    return base
  })
  texture('metal', [99, 111, 111])
  texture('leaf', [61, 107, 53], (x, y, base) => base.map(c => c + ((x * 3 + y * 7) % 5 < 2 ? 18 : -11)))
  texture('terracotta', [157, 76, 43], (_x, y, base) => base.map(c => c + (y < 2 ? 25 : 0)))
  texture('bookRed', [147, 65, 46])
  texture('bookBlue', [52, 104, 122])
  texture('bookGold', [181, 139, 62])
  texture('bookGreen', [69, 100, 58])
  texture('paper', [218, 195, 145], (_x, y, base) => base.map(c => c - (y % 4 === 0 ? 15 : 0)))
  texture('lantern', [255, 188, 83], (x, y, base) => x === 0 || y === 0 ? [220, 129, 43] : base)
  texture('keyboard', [62, 73, 73], (x, y, base) => base.map(c => c + (x % 2 === 0 || y % 4 === 0 ? -22 : 24)))
  texture('soil', [75, 46, 28])
  texture('mountain', [70, 114, 122], (x, y, base) => {
    if (x > 10 && x < 14 && y > 1 && y < 5) return [234, 187, 108]
    const ridge = 6 + Math.abs(x - 5) * .7
    if (y > ridge + 3) return [42, 79, 69]
    if (y > ridge) return [126, 155, 132]
    return base
  })
  texture('gold', [193, 139, 60])
  texture('bark', [87, 62, 38], (x, y, base) => base.map(c => c - (x % 4 === 0 ? 21 : 0) + (y % 3) * 3))

  const vertices: number[] = []
  const roof: number[] = []
  function box(x: number, y: number, z: number, width: number, height: number, depth: number, material: string, options: BoxOptions = {}) {
    const left = x - width / 2
    const right = x + width / 2
    const bottom = y - height / 2
    const top = y + height / 2
    const back = z - depth / 2
    const front = z + depth / 2
    const faces: { points: Point[]; normal: Point; width: number; height: number }[] = [
      { points: [[right, bottom, back], [right, top, back], [right, top, front], [right, bottom, front]], normal: [1, 0, 0], width: depth, height },
      { points: [[left, bottom, front], [left, top, front], [left, top, back], [left, bottom, back]], normal: [-1, 0, 0], width: depth, height },
      { points: [[left, top, front], [right, top, front], [right, top, back], [left, top, back]], normal: [0, 1, 0], width, height: depth },
      { points: [[left, bottom, back], [right, bottom, back], [right, bottom, front], [left, bottom, front]], normal: [0, -1, 0], width, height: depth },
      { points: [[right, bottom, front], [right, top, front], [left, top, front], [left, bottom, front]], normal: [0, 0, 1], width, height },
      { points: [[left, bottom, back], [left, top, back], [right, top, back], [right, bottom, back]], normal: [0, 0, -1], width, height },
    ]
    const destination = options.shadowOnly ? roof : vertices
    for (const face of faces) {
      const u = options.singleTile ? 1 : face.width
      const v = options.singleTile ? 1 : face.height
      const coordinates = face.normal[1] === 0
        ? [[0, v], [0, 0], [u, 0], [u, v]]
        : [[0, v], [u, v], [u, 0], [0, 0]]
      for (const index of [0, 1, 2, 0, 2, 3]) {
        const point = face.points[index]
        const floorOcclusion = .62 + .38 * Math.min(1, Math.max(0, point[1]) / .8)
        const wallOcclusion = .82 + .18 * Math.min(1, Math.min(point[0] + 4.1, point[2] + 3.6) / .7)
        destination.push(...point, ...face.normal, ...coordinates[index], materials[material], floorOcclusion * wallOcclusion, options.emissive ?? 0)
      }
    }
  }

  // Thick floor slab and staggered plank boards keep the silhouette blocky.
  box(0, -.25, 0, 8.4, .45, 7.4, 'stone')
  for (let row = 0; row < 14; row++) {
    for (let column = 0; column < 8; column++) {
      box(-3.5 + column, .012, -3.25 + row * .5, .986, .10, .486, 'oak')
    }
  }
  box(0, .025, 3.5, 8.3, .15, .16, 'timber')
  box(4, .025, 0, .16, .15, 7.1, 'timber')
  for (let x = -3.5; x < 4; x++) {
    for (let y = .5; y < 4; y++) box(x, y, -3.5, .99, .99, .22, y < 1 ? 'stone' : 'plaster')
  }
  box(0, 4.1, -3.5, 8.4, .26, .35, 'timber')
  box(0, 1.04, -3.34, 8, .13, .15, 'trim')
  for (const x of [-3.95, -.25, 3.95]) box(x, 2.05, -3.31, .22, 4.1, .25, 'bark')

  // An actual opening admits the directional light and its window-frame shadows.
  box(-4, .75, 0, .24, 1.5, 7.1, 'stone')
  box(-4, 3.85, 0, .24, .7, 7.1, 'plaster')
  box(-4, 2.5, -2.5, .24, 2, 2, 'plaster')
  box(-4, 2.5, 2.5, .24, 2, 2, 'plaster')
  box(-4, 4.1, 0, .36, .26, 7.4, 'timber')
  for (const z of [-1.5, 0, 1.5]) box(-3.9, 2.5, z, .23, 2.15, .12, 'timber')
  for (const y of [1.5, 2.5, 3.5]) box(-3.9, y, 0, .23, .12, 3.15, 'timber')
  box(-3.78, 1.46, 0, .5, .15, 3.35, 'oak')
  box(-3.91, .97, 0, .2, .13, 7, 'trim')

  // A roof participates in shadows while the camera sees the cutaway interior.
  box(0, 4.3, 0, 8.5, .22, 7.5, 'timber', { shadowOnly: true })

  // Bed and nightstand.
  for (const x of [-3.2, -1.5]) {
    for (const z of [-2.9, -.8]) box(x, .25, z, .22, .5, .22, 'timber')
  }
  box(-2.35, .55, -1.85, 2.05, .32, 2.65, 'timber')
  box(-2.35, .83, -1.85, 1.96, .28, 2.55, 'wool')
  box(-2.35, 1.01, -1.5, 1.99, .19, 1.8, 'blanket')
  box(-2.35, .85, -.65, 1.99, .47, .18, 'blanket')
  box(-2.35, 1.13, -3.15, 2.1, .88, .22, 'timber')
  for (const x of [-2.84, -1.87]) box(x, 1.08, -2.73, .85, .24, .55, 'wool')
  box(-.85, .49, -2.75, .75, .92, .80, 'timber')
  box(-.85, 1.0, -2.75, .85, .12, .9, 'oak')
  for (const y of [.32, .72]) {
    box(-.85, y, -2.32, .61, .3, .08, 'oak')
    box(-.85, y, -2.26, .15, .06, .045, 'gold')
  }

  function lantern(x: number, y: number, z: number) {
    box(x, y, z, .34, .42, .34, 'lantern', { emissive: 2.3 })
    for (const offsetX of [-.18, .18]) {
      for (const offsetZ of [-.18, .18]) {
        box(x + offsetX, y, z + offsetZ, .055, .48, .055, 'black')
      }
    }
    box(x, y - .27, z, .49, .10, .49, 'black')
    box(x, y + .27, z, .49, .10, .49, 'black')
    box(x, y + .36, z, .20, .08, .20, 'gold')
  }
  lantern(-.85, 1.55, -2.75)
  lantern(2.7, 3, -2.1)
  box(2.7, 3.68, -2.1, .055, .58, .055, 'black')
  box(2.7, 4.02, -2.8, .18, .18, 1.55, 'timber')

  // Desk with a single laptop and inset keyboard/trackpad.
  for (const x of [.12, 3.45]) {
    for (const z of [-3.05, -1.68]) box(x, .75, z, .22, 1.5, .22, 'timber')
  }
  box(1.8, 1.55, -2.4, 3.65, .2, 1.72, 'oak')
  box(3.05, .80, -2.45, .70, 1.42, 1.2, 'timber')
  for (const y of [.38, .84, 1.3]) {
    box(3.05, y, -1.82, .62, .35, .08, 'oak')
    box(3.05, y, -1.76, .17, .06, .05, 'gold')
  }
  const base = LAPTOP_BASE
  box(base.x, base.y, base.z, base.width, base.height, base.depth, 'metal')
  box(1.35, 1.78, -2.16, 1.57, .024, .49, 'keyboard', { singleTile: true })
  box(1.35, 1.78, -1.74, .49, .025, .24, 'black')
  const screen = LAPTOP_SCREEN
  box(screen.x, screen.y, screen.z - .08, screen.width + .22, screen.height + .17, .14, 'black')
  box(screen.x, screen.y, screen.z - .005, screen.width, screen.height, .01, 'screen', { emissive: -1, singleTile: true })
  box(2.18, 1.78, -1.97, .045, .02, .045, 'lantern', { emissive: .5 })
  box(.23, 1.75, -2.5, .35, .18, .48, 'bookBlue')
  box(.23, 1.85, -2.5, .29, .025, .43, 'paper')
  box(2.55, 1.8, -1.97, .23, .28, .23, 'wool')
  box(2.55, 1.946, -1.97, .16, .015, .16, 'soil')
  box(2.72, 1.8, -1.97, .09, .15, .10, 'wool')

  // The chair is tucked aside to keep the first-person laptop path clear.
  box(2.5, .8, -.55, .95, .17, .95, 'timber')
  box(2.5, .92, -.55, .88, .13, .88, 'blanket')
  box(2.5, 1.22, -.1, .95, .80, .15, 'blanket')
  for (const x of [2.12, 2.88]) {
    for (const z of [-.92, -.18]) box(x, .40, z, .13, .8, .13, 'timber')
  }

  const bookColors = ['bookRed', 'bookBlue', 'bookGold', 'bookGreen']
  for (const z of [1.78, 3.08]) box(-3.58, 1.36, z, .76, 2.7, .16, 'timber')
  box(-3.96, 1.35, 2.43, .12, 2.7, 1.44, 'timber')
  for (const y of [.15, .82, 1.49, 2.16, 2.83]) box(-3.55, y, 2.43, .85, .13, 1.47, 'oak')
  for (let row = 0; row < 4; row++) {
    let z = 1.88
    for (let index = 0; index < 6; index++) {
      const width = .12 + random() * .065
      const height = .35 + random() * .18
      box(-3.35, .22 + row * .67 + height / 2, z + width / 2, .43, height, width, bookColors[(row + index) % 4])
      z += width + .025
    }
  }
  box(1.1, 3.12, -3.15, 3.0, .16, .61, 'oak')
  for (const x of [-.15, 2.35]) box(x, 2.94, -3.28, .14, .25, .27, 'timber')
  for (let index = 0; index < 7; index++) {
    const height = .32 + random() * .18
    box(-.07 + index * .19, 3.21 + height / 2, -3.14, .15, height, .33, bookColors[index % 4])
  }

  // Original little alpaca sculpture, a woolly body, tall neck and square ears.
  box(1.95, 3.44, -3.10, .53, .35, .34, 'wool')
  for (const x of [1.77, 2.13]) {
    for (const z of [-3.20, -3.0]) box(x, 3.28, z, .09, .22, .09, 'wool')
  }
  box(2.15, 3.66, -3.08, .22, .47, .24, 'wool')
  box(2.15, 3.91, -3.02, .29, .24, .31, 'wool')
  for (const x of [2.05, 2.24]) {
    box(x, 4.09, -3.10, .07, .22, .09, 'wool')
    box(x, 3.94, -2.858, .045, .045, .018, 'black')
  }
  box(2.15, 3.84, -2.84, .12, .07, .075, 'paper')
  box(1.94, 3.64, -3.10, .28, .055, .40, 'blanket')

  // A woven rug, low table and a leafy plant anchor the foreground.
  for (let x = 0; x < 4; x++) {
    for (let z = 0; z < 3; z++) box(-1.5 + x, .09, .35 + z, .99, .05, .99, 'rug')
  }
  box(-.8, .62, 1.85, 1.38, .16, .94, 'oak')
  for (const x of [-1.35, -.25]) {
    for (const z of [1.48, 2.22]) box(x, .32, z, .17, .6, .17, 'timber')
  }
  box(-1.01, .74, 1.86, .52, .08, .39, 'bookGreen')
  box(-1.01, .79, 1.86, .47, .025, .35, 'paper')
  box(-.47, .79, 1.9, .21, .20, .21, 'terracotta')

  box(3.35, .33, 2.25, .68, .55, .68, 'terracotta')
  box(3.35, .62, 2.25, .57, .045, .57, 'soil')
  box(3.35, 1.05, 2.25, .14, .9, .14, 'bark')
  for (let index = 0; index < 24; index++) {
    const y = .98 + random() * .9
    const x = (random() - .5) * .85
    const z = (random() - .5) * .85
    box(3.35 + x, y, 2.25 + z, .31, .25, .31, 'leaf')
  }
  box(-2.35, 2.75, -3.32, 1.63, 1.15, .12, 'timber')
  box(-2.35, 2.75, -3.25, 1.43, .95, .02, 'mountain', { singleTile: true })
  box(-2.35, 2.75, -3.237, 1.50, .035, .02, 'trim')

  return {
    vertices: new Float32Array([...vertices, ...roof]),
    visibleVertexCount: vertices.length / 11,
    atlas,
  }
}
