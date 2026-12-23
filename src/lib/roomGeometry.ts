type Point = [number, number, number]
type Color = [number, number, number]
type TexturePattern = (x: number, y: number, base: Color) => number[]
type BoxOptions = { emissive?: number; singleTile?: boolean; shadowOnly?: boolean }

// Front face of the display in world coordinates, shared with the desk camera.
export const LAPTOP_SCREEN = { x: 1.35, y: 2.17, z: -2.35, width: 1.28, height: .76 }
export const LAPTOP_BASE = { x: 1.35, y: 1.685, z: -2.0, width: 1.43, height: .05, depth: .82 }

/** Original pixel materials and voxel furniture for the portfolio room. */
export function createRoomGeometry() {
  let seed = 174
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = 512
  const context = atlas.getContext('2d')
  if (!context) throw new Error('Room texture canvas is unavailable')
  const pixels = context.createImageData(atlas.width, atlas.height)
  const materials: Record<string, number> = {}

  function texture(name: string, base: Color, pattern?: TexturePattern) {
    const index = Object.keys(materials).length
    materials[name] = index
    const originX = index % 8 * 64
    const originY = Math.floor(index / 8) * 64
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const color = pattern ? pattern(x / 4, y / 4, base) : base
        const noise = (random() - .5) * 1.3
        const offset = ((originY + y) * atlas.width + originX + x) * 4
        pixels.data[offset] = Math.round(color[0] + noise)
        pixels.data[offset + 1] = Math.round(color[1] + noise)
        pixels.data[offset + 2] = Math.round(color[2] + noise)
        pixels.data[offset + 3] = 255
      }
    }
  }

  const wood: TexturePattern = (x, y, base) => {
    const grain = Math.sin(y * 5.5 + Math.sin(x * .35) * .6) * 1.8 + Math.sin(y * 15 + x * .12) * .8
    return base.map(channel => channel + grain)
  }
  const stone: TexturePattern = (x, y, base) => base.map(c => c + Math.sin(x * .6 + y * .8) * .7)

  texture('oak', [155, 130, 95], wood)
  texture('timber', [94, 77, 58], wood)
  texture('plaster', [210, 207, 183])
  texture('trim', [125, 112, 87], wood)
  texture('stone', [106, 111, 101], stone)
  texture('wool', [230, 225, 207])
  texture('blanket', [98, 117, 103])
  texture('rug', [171, 173, 148])
  texture('black', [27, 32, 34])
  // Tile 9 is the laptop display, whose emission is controlled by the renderer.
  texture('screen', [22, 36, 38], (x, y, base) => {
    if (y === 2 && x > 1 && x < 14) return [100, 169, 124]
    if (y > 5 && y < 13 && y % 3 === 0 && x > 2 && x < 13 - y % 4) return [64, 114, 88]
    return base
  })
  texture('metal', [99, 111, 111])
  texture('leaf', [83, 122, 63], (x, y, base) => base.map(c => c + Math.sin(x * 2 + y * 3) * 3))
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
  texture('bark', [105, 99, 81], wood)

  texture('plushCream', [239, 228, 198])
  texture('plushFace', [239, 228, 198])
  texture('plushGreen', [67, 158, 65])
  texture('plushFlower', [244, 198, 48])
  texture('plushPink', [224, 202, 170])
  texture('plushEye', [62, 31, 51])
  texture('plushNose', [26, 25, 23])
  texture('plushRed', [163, 48, 35])
  texture('plushFur', [67, 158, 65])
  for (let i = 0; i < 5; i++) texture(`plank${i}`, [151 + i * 3, 126 + i * 3, 94 + i * 2], wood)

  context.putImageData(pixels, 0, 0)

  // A second, non-overlapping UV set stores offline Cycles illumination.
  const lightUvs = new Float32Writer(115_000 * 2)
  const lightmapSize = 2048
  const shelves: { x: number; y: number; height: number }[] = []
  function island(width: number, height: number) {
    const w = Math.max(4, Math.ceil(width * 32)), h = Math.max(4, Math.ceil(height * 32))
    let shelf = shelves.filter(row => row.height >= h && row.x + w + 3 <= lightmapSize).sort((a, b) => a.height - b.height)[0]
    if (!shelf) {
      const y = shelves.length ? shelves[shelves.length - 1].y + shelves[shelves.length - 1].height + 6 : 3
      shelf = { x: 3, y, height: h }; shelves.push(shelf)
    }
    const x = shelf.x, y = shelf.y
    shelf.x += w + 6
    if (y + h + 3 > lightmapSize) throw new Error('Room lightmap atlas is full')
    return (u: number, v: number) => [(x + u * (w - 1) + .5) / lightmapSize, (y + v * (h - 1) + .5) / lightmapSize]
  }
  const vertices = new Float32Writer(115_000 * 11)
  // Only share vertices within a surface. Face normals, material boundaries
  // and the two sides of a UV seam must remain distinct.
  const indices = new Uint32Array(380_000)
  let count = 0
  function grid(rows: number, columns: number, emit: (row: number, column: number) => void) {
    const base = vertices.length / 11
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) emit(i, j)
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < columns - 1; j++) {
      const a = base + i * columns + j
      const b = a + columns
      indices[count++] = a
      indices[count++] = b
      indices[count++] = b + 1
      indices[count++] = a
      indices[count++] = b + 1
      indices[count++] = a + 1
    }
  }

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
    for (const face of faces) {
      const lightUv = options.shadowOnly ? null : island(face.width, face.height)
      const u = options.singleTile ? 1 : face.width
      const v = options.singleTile ? 1 : face.height
      const coordinates = face.normal[1] === 0
        ? [[0, v], [0, 0], [u, 0], [u, v]]
        : [[0, v], [u, v], [u, 0], [0, 0]]
      const radius = options.singleTile || options.shadowOnly ? 0 : Math.min(.035, width * .12, height * .18, depth * .12)
      const [origin, across, , down] = face.points
      const [uv0, uv1, , uv3] = coordinates
      function vertex(a: number, b: number) {
        let px = origin[0] + (across[0] - origin[0]) * a + (down[0] - origin[0]) * b
        let py = origin[1] + (across[1] - origin[1]) * a + (down[1] - origin[1]) * b
        let pz = origin[2] + (across[2] - origin[2]) * a + (down[2] - origin[2]) * b
        let [nx, ny, nz] = face.normal
        if (radius > 0) {
          const ix = Math.max(left + radius, Math.min(right - radius, px))
          const iy = Math.max(bottom + radius, Math.min(top - radius, py))
          const iz = Math.max(back + radius, Math.min(front - radius, pz))
          const length = Math.hypot(px - ix, py - iy, pz - iz)
          nx = (px - ix) / length
          ny = (py - iy) / length
          nz = (pz - iz) / length
          px = ix + nx * radius
          py = iy + ny * radius
          pz = iz + nz * radius
        }
        const s = uv0[0] + (uv1[0] - uv0[0]) * a + (uv3[0] - uv0[0]) * b
        const t = uv0[1] + (uv1[1] - uv0[1]) * a + (uv3[1] - uv0[1]) * b
        const floorOcclusion = .84 + .16 * Math.min(1, Math.max(0, py) / .8)
        const wallOcclusion = .9 + .1 * Math.min(1, Math.min(px + 4.1, pz + 3.6) / .7)
        vertices.push(px, py, pz, nx, ny, nz, s, t, materials[material], floorOcclusion * wallOcclusion, options.emissive ?? 0)
        if (lightUv) lightUvs.push(...lightUv(b, a))
      }
      // Keep broad faces flat; tessellate only a narrow rounded rim.
      const edgeA = Math.hypot(...face.points[1].map((c, axis) => c - face.points[0][axis]))
      const edgeB = Math.hypot(...face.points[3].map((c, axis) => c - face.points[0][axis]))
      const steps = (edge: number) => radius ? [0, radius * .293 / edge, radius / edge, 1 - radius / edge, 1 - radius * .293 / edge, 1] : [0, 1]
      const aa = steps(edgeA), bb = steps(edgeB)
      grid(aa.length, bb.length, (i, j) => vertex(aa[i], bb[j]))
    }
  }


  // Thick floor slab and staggered plank boards keep the silhouette blocky.
  box(0, -.25, 0, 8.4, .45, 7.4, 'stone')
  for (let row = 0; row < 18; row++) {
    const stagger = row % 3 * .53
    for (let column = -1; column < 6; column++) {
      const left = Math.max(-4, -4 + column * 1.6 + stagger)
      const right = Math.min(4, -4 + (column + 1) * 1.6 + stagger)
      if (right > left) box((left + right) / 2, .012, -3.3 + row * .39, right - left - .012, .10, .378, `plank${(row + column + 5) % 5}`)
    }
  }
  box(0, .025, 3.5, 8.3, .15, .16, 'timber')
  box(4, .025, 0, .16, .15, 7.1, 'timber')
  box(0, 2, -3.5, 8.2, 4.05, .22, 'plaster')
  box(0, 4.1, -3.5, 8.4, .26, .35, 'timber')
  box(0, 1.04, -3.34, 8, .13, .15, 'trim')
  for (const x of [-3.95, 3.95]) box(x, 2.05, -3.31, .16, 4.1, .19, 'trim')

  // An actual opening admits the directional light and its window-frame shadows.
  box(-4, .75, 0, .24, 1.5, 7.1, 'plaster')
  box(-4, 3.85, 0, .24, .7, 7.1, 'plaster')
  box(-4, 2.5, -2.5, .24, 2, 2, 'plaster')
  box(-4, 2.5, 2.5, .24, 2, 2, 'plaster')
  box(-4, 4.1, 0, .36, .26, 7.4, 'timber')
  for (const z of [-1.5, 0, 1.5]) box(-3.9, 2.5, z, .23, 2.15, .12, 'timber')
  for (const y of [1.5, 2.5, 3.5]) box(-3.9, y, 0, .23, .12, 3.15, 'timber')
  box(-3.78, 1.46, 0, .5, .15, 3.35, 'oak')
  box(-3.91, .97, 0, .2, .13, 7, 'trim')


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
  box(1.35, 1.716, -2.12, 1.23, .024, .49, 'keyboard', { singleTile: true })
  box(1.35, 1.716, -1.76, .40, .025, .24, 'black')
  const screen = LAPTOP_SCREEN
  box(screen.x, screen.y, screen.z - .035, screen.width + .10, screen.height + .09, .06, 'black')
  box(screen.x, screen.y, screen.z - .005, screen.width, screen.height, .01, 'screen', { emissive: -1, singleTile: true })
  box(2.0, 1.716, -1.97, .045, .02, .045, 'lantern', { emissive: .5 })
  box(.23, 1.75, -2.5, .35, .18, .48, 'bookBlue')
  box(.23, 1.85, -2.5, .29, .025, .43, 'paper')

  // Center the chair on the laptop; its back stays below the desk camera.
  box(LAPTOP_BASE.x, .8, -.55, .95, .17, .95, 'timber')
  box(LAPTOP_BASE.x, .92, -.55, .88, .13, .88, 'blanket')
  box(LAPTOP_BASE.x, 1.22, -.1, .95, .80, .15, 'blanket')
  for (const x of [LAPTOP_BASE.x - .38, LAPTOP_BASE.x + .38]) {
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

  // Mayreel plush from the owner's photograph: one pear-shaped green body,
  // inset cream face, short ears, embroidered eyes and flattened felt flowers.
  const px = -2.18, py = 1.80, pz = -1.25, yaw = .48
  const rotate = (x: number, y: number, z: number): Point => [px + x * Math.cos(yaw) + z * Math.sin(yaw), py + y, pz - x * Math.sin(yaw) + z * Math.cos(yaw)]
  const bodyPoint = (a: number, b: number) => {
    const nx = Math.sin(a) * Math.cos(b), ny = Math.cos(a), nz = Math.sin(a) * Math.sin(b)
    const fullness = 1.0 - ny * .10
    const normal = [nx / .65, ny / .70, nz / .52]
    const length = Math.hypot(...normal)
    const n = normal.map(c => c / length)
    const point = rotate(nx * .65 * fullness, ny * .70, nz * .52 * fullness)
    const rotatedNormal = [n[0] * Math.cos(yaw) + n[2] * Math.sin(yaw), n[1], -n[0] * Math.sin(yaw) + n[2] * Math.cos(yaw)]
    return { point, normal: rotatedNormal, nx, ny, nz }
  }
  const bodyLightUv = island(Math.PI * 1.3, Math.PI * .70)
  function plushVertex(a: number, b: number) {
    const p = bodyPoint(a, b)
    vertices.push(...p.point, ...p.normal, p.nx, p.ny, materials.plushGreen, 1, 0)
    lightUvs.push(...bodyLightUv(b / (Math.PI * 2), a / Math.PI))
  }
  grid(49, 73, (i, j) => plushVertex(i / 48 * Math.PI, j / 72 * Math.PI * 2))
  // Apply the plush transform in double precision before the only Float32 write.
  function part(x: number, y: number, z: number, rx: number, ry: number, rz: number, material: string) {
    const lightUv = island(Math.PI * (rx + rz), Math.PI * ry)
    const cos = Math.cos(yaw), sin = Math.sin(yaw)
    function vertex(latitude: number, longitude: number) {
      const a = latitude / 16 * Math.PI, b = longitude / 24 * Math.PI * 2
      const nx = Math.sin(a) * Math.cos(b), ny = Math.cos(a), nz = Math.sin(a) * Math.sin(b)
      const length = Math.hypot(nx / rx, ny / ry, nz / rz)
      const normalX = (nx / rx) / length, normalY = (ny / ry) / length, normalZ = (nz / rz) / length
      const point = rotate((0 + nx * rx) + x, (0 + ny * ry) + y, (0 + nz * rz) + z)
      vertices.push(...point, normalX * cos + normalZ * sin, normalY, -normalX * sin + normalZ * cos, .5, .5, materials[material], 1, 0)
      lightUvs.push(...lightUv(longitude / 24, latitude / 16))
    }
    grid(17, 25, vertex)
  }
  // Short, tapered fleece tufts affect the silhouette as well as the shading.
  // Deterministic placement keeps the model stable between room visits.
  for (let i = 0; i < 8500; i++) {
    const ny = 1 - 2 * (i + .5) / 8500
    const p = bodyPoint(Math.acos(ny), i * 2.399963)
    const faceY = (p.ny - .32) / .37
    const faceEdge = Math.pow(p.nx / .62, 2) + faceY * faceY
    if (p.nz > .45 && faceEdge < 1.08) continue
    const n = p.normal
    const tangent: Point = [n[2], 0, -n[0]]
    const len = Math.hypot(...tangent) || 1
    const width = .0035 + random() * .002
    const height = .008 + random() * .012
    for (const side of [-1, 1, 0]) {
      const point = p.point.map((c, axis) => c + (side ? tangent[axis] / len * width * side : n[axis] * height))
      indices[count++] = vertices.length / 11
      vertices.push(...point, ...n, p.nx, p.ny, materials.plushFur, .88 + random() * .12, 0)
      lightUvs.push(...bodyLightUv((i * 2.399963 % (Math.PI * 2)) / (Math.PI * 2), Math.acos(ny) / Math.PI))
    }
  }
  // Small ears and feet emerge from the single stuffed body.
  for (const dx of [-.29, .29]) {
    part(dx, .69, -.015, .115, .24, .075, 'plushCream')
    part(dx, .70, .052, .063, .15, .015, 'plushPink')
    part(dx * .86, -.65, .12, .10, .09, .115, 'plushCream')
  }
  function flower(x: number, y: number, z: number, size: number) {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5
      part(x + Math.cos(a) * size * .58, y + Math.sin(a) * size * .58, z, size * .43, size * .43, .018, 'plushFlower')
    }
    part(x, y, z + .022, size * .27, size * .27, .018, 'gold')
  }
  flower(-.45, .49, .24, .17)
  flower(.48, .43, .25, .17)
  part(.43, .57, .20, .12, .075, .04, 'plushRed')
  flower(-.50, -.34, .29, .09)
  flower(.50, -.34, .29, .09)
  flower(0, -.57, .31, .095)

  // One woven rug with a quiet border, instead of repeated high-contrast tiles.
  box(0, .085, 1.35, 4.1, .055, 3.05, 'wool')
  box(0, .116, 1.35, 3.87, .015, 2.82, 'rug')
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

  const visibleVertexCount = count
  // A roof participates in shadows while the camera sees the cutaway interior.
  box(0, 4.3, 0, 8.5, .22, 7.5, 'timber', { shadowOnly: true })
  if (count > indices.length) throw new Error('Room index buffer is full')
  return {
    indices: indices.subarray(0, count),
    vertices: vertices.view(),
    visibleVertexCount,
    lightUvs: lightUvs.view(),
    lightmapSize,
    atlas,
  }
}

class Float32Writer {
  private buffer: Float32Array
  length = 0

  constructor(capacity: number) {
    this.buffer = new Float32Array(capacity)
  }

  push(...values: number[]) {
    if (this.length + values.length > this.buffer.length) {
      const grown = new Float32Array(Math.max(this.length + values.length, this.buffer.length * 2))
      grown.set(this.buffer)
      this.buffer = grown
    }
    for (let i = 0; i < values.length; i++) this.buffer[this.length++] = values[i]
  }

  view() {
    return this.buffer.subarray(0, this.length)
  }
}
