type Point = [number, number, number]

/** Separate, inexpensive outdoor mesh: the room's baked UVs stay untouched. */
export function createRoomTerrain() {
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = 512
  const context = atlas.getContext('2d')
  if (!context) throw new Error('Terrain texture canvas is unavailable')
  const random = (x: number, z: number) => {
    const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
    return n - Math.floor(n)
  }
  // These tile IDs avoid the room shader's animated plush and screen materials.
  const grass = 11, soil = 20, stone = 4, stem = 16, cream = 17, gold = 22, pink = 13
  const colors: [number, Point][] = [
    [grass, [108, 137, 73]], [soil, [118, 85, 57]], [stone, [116, 118, 103]],
    [stem, [80, 113, 57]], [cream, [239, 228, 190]], [gold, [220, 174, 69]], [pink, [189, 125, 118]],
  ]
  const pixels = context.createImageData(atlas.width, atlas.height)
  for (const [tile, color] of colors) {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const variation = (random(Math.floor(x / 4) + tile, Math.floor(y / 4)) - .5) * (tile === soil ? 16 : 9)
      const offset = ((Math.floor(tile / 8) * 64 + y) * atlas.width + tile % 8 * 64 + x) * 4
      pixels.data[offset] = Math.round(color[0] + variation)
      pixels.data[offset + 1] = Math.round(color[1] + variation)
      pixels.data[offset + 2] = Math.round(color[2] + variation)
      pixels.data[offset + 3] = 255
    }
  }
  context.putImageData(pixels, 0, 0)
  const vertices: number[] = []
  function face(points: Point[], normal: Point, tile: number, shade = 1) {
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]]
    for (const i of [0, 1, 2, 0, 2, 3]) vertices.push(...points[i], ...normal, ...uv[i], tile, shade, 0)
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, tile: number) {
    const l = x - w / 2, r = x + w / 2, b = y - h / 2, t = y + h / 2, k = z - d / 2, f = z + d / 2
    face([[l,t,k],[l,t,f],[r,t,f],[r,t,k]], [0,1,0], tile)
    face([[l,b,f],[l,b,k],[r,b,k],[r,b,f]], [0,-1,0], tile, .8)
    face([[l,b,f],[r,b,f],[r,t,f],[l,t,f]], [0,0,1], tile)
    face([[r,b,k],[l,b,k],[l,t,k],[r,t,k]], [0,0,-1], tile)
    face([[r,b,f],[r,b,k],[r,t,k],[r,t,f]], [1,0,0], tile)
    face([[l,b,k],[l,b,f],[l,t,f],[l,t,k]], [-1,0,0], tile)
  }

  // A stepped, softly irregular outline, wide enough to support every room corner.
  const size = .65, top = -.43
  const cells = new Map<string, { x: number; z: number; bottom: number }>()
  for (let x = -8; x <= 8; x++) for (let z = -7; z <= 7; z++) {
    const outline = Math.pow(Math.abs(x * size) / 5.45, 4) + Math.pow(Math.abs(z * size) / 4.85, 4)
    if (outline > 1.0 + random(x, z) * .12) continue
    cells.set(`${x},${z}`, { x, z, bottom: -1.48 - random(x + 3, z) * .20 })
  }
  for (const { x, z, bottom } of cells.values()) {
    const l = (x - .5) * size, r = (x + .5) * size, k = (z - .5) * size, f = (z + .5) * size
    face([[l,top,k],[l,top,f],[r,top,f],[r,top,k]], [0,1,0], grass, .94 + random(x,z) * .06)
    face([[l,bottom,f],[l,bottom,k],[r,bottom,k],[r,bottom,f]], [0,-1,0], stone, .8)
    for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const neighbour = cells.get(`${x + dx},${z + dz}`)
      const levels: [number, number, number][] = neighbour
        ? [[bottom, Math.min(neighbour.bottom, top), stone]]
        : [[top - .13, top, grass], [-1.08, top - .13, soil], [bottom, -1.08, stone]]
      for (const [low, high, tile] of levels) {
        if (high <= low) continue
        const points: Point[] = dx
          ? [[dx > 0 ? r : l,low,k],[dx > 0 ? r : l,low,f],[dx > 0 ? r : l,high,f],[dx > 0 ? r : l,high,k]]
          : [[l,low,dz > 0 ? f : k],[r,low,dz > 0 ? f : k],[r,high,dz > 0 ? f : k],[l,high,dz > 0 ? f : k]]
        face(points, [dx,0,dz], tile, .9)
      }
    }
  }

  // Sparse corner details keep the room itself the focal point.
  for (const [x, z, width] of [[-4.65,2.65,.48],[-4.9,2.3,.26],[4.8,1.65,.43],[4.6,2.1,.25],[-2.8,4.25,.34]]) {
    box(x, top + width * .22, z, width, width * .44, width * .72, stone)
    box(x + width * .06, top + width * .48, z, width * .62, width * .12, width * .5, stone)
  }
  for (const [cx, cz] of [[-4.7,.7],[-3.6,4.2],[2.6,4.25],[4.7,-.9]]) {
    for (let i = 0; i < 3; i++) {
      const x = cx + (random(i, cx) - .5) * .4, z = cz + (random(cz, i) - .5) * .35
      const height = .18 + random(x,z) * .12
      box(x, top + height / 2, z, .035, height, .035, stem)
      box(x + .045, top + height * .4, z, .10, .025, .04, grass)
      const petals = i === 2 ? pink : cream
      box(x, top + height, z, .17, .035, .065, petals)
      box(x, top + height, z, .065, .035, .17, petals)
      box(x, top + height + .025, z, .055, .035, .055, gold)
    }
  }
  return { vertices: new Float32Array(vertices), atlas }
}
