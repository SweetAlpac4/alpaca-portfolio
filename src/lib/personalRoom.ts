import { requestFrame, cancelFrame } from './animationFrames'
import roomLighting from '../assets/room/manifest.json'
import dayLightingUrl from '../assets/room/day.webp'
import nightLightingUrl from '../assets/room/night.webp'
import wallpaperUrl from '../assets/room/laptop-wallpaper.jpg'
import { createRoomGeometry, LAPTOP_BASE, LAPTOP_SCREEN } from './roomGeometry'
import { createRoomTerrain } from './roomTerrain'
import { ROOM_HOTSPOTS, type RoomHotspotId } from './roomHotspots'
import { createRoomObjectRenderer, type RoomObjectGeometry } from './roomObjectRenderer'

export type RoomLighting = 'sunset' | 'night'
export type RoomRenderer = {
  beginPointer: (event: PointerEvent) => void
  approachLaptop: () => void
  leaveLaptop: () => void
  setLighting: (mode: RoomLighting) => void
  squish: () => void
  dispose: () => void
}

type RoomOptions = {
  onLaptop: () => void
  onApproach?: () => void
  onReady: () => void
  onError: () => void
  onPlushPosition?: (x: number, y: number) => void
  onLaptopPosition?: (x: number, y: number) => void
  onHotspotPosition?: (id: RoomHotspotId, x: number, y: number, width: number, height: number, visible: boolean) => void
  onHotspot?: (id: RoomHotspotId) => void
  onScreenBounds?: (left: number, top: number, width: number, height: number) => void
}
type Vector3 = [number, number, number]
type Camera = { eye: Vector3; target: Vector3 }

const LAPTOP: Vector3 = [LAPTOP_SCREEN.x, LAPTOP_SCREEN.y, LAPTOP_SCREEN.z]
const HALF_FOV_TAN = Math.tan(Math.PI / 8)
const SUN: Vector3 = [-12, 7, 3]
const SHADOW_SIZE = 2048
const clamp = (value: number, minimum: number, maximum: number) => Math.min(maximum, Math.max(minimum, value))
const subtract = (a: Vector3, b: Vector3): Vector3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vector3, b: Vector3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vector3, b: Vector3): Vector3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
function normalize(vector: Vector3): Vector3 {
  const length = Math.hypot(...vector) || 1
  return [vector[0] / length, vector[1] / length, vector[2] / length]
}
function mix(a: Vector3, b: Vector3, amount: number): Vector3 {
  return [a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount, a[2] + (b[2] - a[2]) * amount]
}
function multiply(a: Float32Array, b: Float32Array) {
  const result = new Float32Array(16)
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 4; i++) result[column * 4 + row] += a[i * 4 + row] * b[column * 4 + i]
    }
  }
  return result
}
function lookAt(eye: Vector3, target: Vector3) {
  const forward = normalize(subtract(eye, target))
  const right = normalize(cross([0, 1, 0], forward))
  const up = cross(forward, right)
  return new Float32Array([
    right[0], up[0], forward[0], 0,
    right[1], up[1], forward[1], 0,
    right[2], up[2], forward[2], 0,
    -dot(right, eye), -dot(up, eye), -dot(forward, eye), 1,
  ])
}
function perspective(aspect: number) {
  const scale = 1 / HALF_FOV_TAN
  const near = .08
  const far = 70
  return new Float32Array([
    scale / aspect, 0, 0, 0,
    0, scale, 0, 0,
    0, 0, -(far + near) / (far - near), -1,
    0, 0, -2 * far * near / (far - near), 0,
  ])
}
function orthographic() {
  return new Float32Array([
    1 / 8, 0, 0, 0,
    0, 1 / 8, 0, 0,
    0, 0, -2 / 39.9, 0,
    0, 0, -40.1 / 39.9, 1,
  ])
}
function project(point: Vector3, matrix: Float32Array): Vector3 {
  const [x, y, z] = point
  const w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15]
  return [
    (matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) / w,
    (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) / w,
    (matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]) / w,
  ]
}

const vertexSource = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in float tile;
layout(location=4) in float ambient;
layout(location=5) in float emission;
layout(location=6) in vec2 bakedUv;
uniform mat4 viewProjection;
uniform mat4 lightProjection;
uniform float squish;
out vec3 worldPosition;
out vec3 surfaceNormal;
out vec2 textureUv;
out vec2 lightingUv;
out float textureTile;
out float ambientOcclusion;
out float emissive;
out vec4 shadowPosition;
void main() {
  vec3 posed = position;
  // Gold flower centers share the plush deformation; other gold stays rigid.
  bool flowerCenter = abs(tile - 22.0) < .5 && distance(position, vec3(-2.18, 1.80, -1.25)) < 1.0;
  if ((tile >= 24.0 && tile <= 32.0) || flowerCenter) {
    vec3 pivot = vec3(-2.18, 1.10, -1.25);
    posed = pivot + (position - pivot) * vec3(1.0 + squish * .22, 1.0 - squish * .28, 1.0 + squish * .18);
  }
  worldPosition = posed;
  surfaceNormal = normal;
  textureUv = uv;
  lightingUv = bakedUv;
  textureTile = tile;
  ambientOcclusion = ambient;
  emissive = emission;
  shadowPosition = lightProjection * vec4(position, 1.0);
  gl_Position = viewProjection * vec4(posed, 1.0);
}`

const fragmentSource = `#version 300 es
precision highp float;
in vec3 worldPosition;
in vec3 surfaceNormal;
in vec2 textureUv;
in vec2 lightingUv;
in float textureTile;
in float ambientOcclusion;
in float emissive;
in vec4 shadowPosition;
uniform sampler2D atlas;
uniform sampler2D dayLighting;
uniform sampler2D nightLighting;
uniform sampler2D wallpaper;
uniform vec2 wallpaperFit;
uniform float bakedReady;
uniform sampler2D shadowMap;
uniform vec3 sunDirection;
uniform vec3 eye;
uniform float night;
out vec4 color;

float sunlight() {
  vec3 coordinate = shadowPosition.xyz / shadowPosition.w * .5 + .5;
  if (any(lessThan(coordinate, vec3(0.0))) || any(greaterThan(coordinate, vec3(1.0)))) return 0.0;
  float bias = max(.003 * (1.0 - dot(normalize(surfaceNormal), sunDirection)), .0015);
  float visibility = 0.0;
  for (int x = -2; x <= 2; x++) {
    for (int y = -2; y <= 2; y++) {
      float depth = texture(shadowMap, coordinate.xy + vec2(float(x), float(y)) * 3.0 / 2048.0).r;
      visibility += step(coordinate.z - bias, depth);
    }
  }
  return visibility / 25.0;
}
vec3 lamp(vec3 position, vec3 hue, float intensity) {
  vec3 direction = position - worldPosition;
  float attenuation = 1.0 / (1.0 + dot(direction, direction) * .9);
  return hue * intensity * attenuation * max(dot(normalize(surfaceNormal), normalize(direction)), .06);
}
vec3 filmic(vec3 value) {
  return clamp((value * (2.51 * value + .03)) / (value * (2.43 * value + .59) + .14), 0.0, 1.0);
}
float fleeceNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec3 q = vec3(127.1, 311.7, 74.7);
  float a = mix(fract(sin(dot(i,q))*43758.5453), fract(sin(dot(i+vec3(1,0,0),q))*43758.5453), f.x);
  float b = mix(fract(sin(dot(i+vec3(0,1,0),q))*43758.5453), fract(sin(dot(i+vec3(1,1,0),q))*43758.5453), f.x);
  float c = mix(fract(sin(dot(i+vec3(0,0,1),q))*43758.5453), fract(sin(dot(i+vec3(1,0,1),q))*43758.5453), f.x);
  float d = mix(fract(sin(dot(i+vec3(0,1,1),q))*43758.5453), fract(sin(dot(i+vec3(1,1,1),q))*43758.5453), f.x);
  return mix(mix(a,b,f.y),mix(c,d,f.y),f.z);
}
float stitch(vec2 p, vec2 a, vec2 b) {
  vec2 d = b-a;
  return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.0,1.0));
}
void main() {
  float id = floor(textureTile + .5);
  vec2 cell = vec2(mod(id, 8.0), floor(id / 8.0));
  vec2 coordinate = (cell * 64.0 + clamp(fract(textureUv) * 64.0, vec2(.5), vec2(63.5))) / 512.0;
  vec3 base = pow(texture(atlas, coordinate).rgb, vec3(2.2));
  // Analytic key edges stay crisp when the camera approaches the slim laptop.
  if (id == 19.0) {
    vec2 keys = fract(textureUv * vec2(14.0, 5.0));
    vec2 edge = min(keys, 1.0 - keys);
    vec2 aa = max(fwidth(textureUv * vec2(14.0, 5.0)), vec2(.001));
    float cap = smoothstep(.07-aa.x, .07+aa.x, edge.x) * smoothstep(.10-aa.y, .10+aa.y, edge.y);
    base = pow(mix(vec3(.12,.15,.17), vec3(.29,.33,.35), cap), vec3(2.2));
  }
  bool plush = id >= 24.0 && id <= 32.0;
  if (id == 26.0 || id == 32.0) {
    base = pow(vec3(.25,.59,.25), vec3(2.2));
    if (id == 26.0 && dot(normalize(surfaceNormal), vec3(.46178,0,.88699)) > .48) {
      vec2 p = textureUv;
      float notch = .065 * exp(-pow(p.x / .17, 2.0));
      float ellipse = length(vec2(p.x / .62, (p.y - .32 + notch) / .37));
      float aa = max(fwidth(ellipse), .003);
      float applique = 1.0 - smoothstep(1.0-aa,1.0+aa,ellipse);
      vec3 cream = pow(vec3(.94,.89,.77), vec3(2.2));
      // A narrow stitched edge defines a fabric applique without a raised muzzle.
      cream *= 1.0 - .10 * smoothstep(.90,.99,ellipse);
      base = mix(base, cream, applique);
      vec2 eyes = abs(vec2(abs(p.x)-.24, p.y-.35)) - vec2(.057,.12);
      float eye = 1.0-smoothstep(-.006,.006,max(eyes.x,eyes.y));
      vec3 thread = mix(vec3(.12,.055,.09),vec3(.27,.11,.22),smoothstep(.32,.40,p.y));
      base = mix(base,pow(thread,vec3(2.2)),eye*applique);
      vec2 nose = abs(p-vec2(0,.20))-vec2(.042,.030);
      float mark = 1.0-smoothstep(-.004,.004,max(nose.x,nose.y));
      float mouth = min(stitch(p,vec2(0,.18),vec2(-.044,.085)),stitch(p,vec2(0,.18),vec2(.044,.085)));
      mark = max(mark,1.0-smoothstep(.007,.014,mouth));
      base = mix(base,vec3(.006),mark*applique);
    }
  }
  if (plush) {
    // Fine fleece is band-limited so it becomes soft cloth, not pixel noise, at a distance.
    float detail = 1.0-smoothstep(.012,.035,length(fwidth(worldPosition)));
    float nap = fleeceNoise(worldPosition * 160.0);
    float weave = fleeceNoise(worldPosition * 48.0);
    base *= .91 + weave * .14 + (nap-.5) * .25 * detail;
  }
  vec3 normal = normalize(surfaceNormal);
  vec3 light;
  if (bakedReady > .5) {
    vec3 daylight = pow(texture(dayLighting, lightingUv).rgb, vec3(2.0)) * 4.0;
    vec3 moonlight = pow(texture(nightLighting, lightingUv).rgb, vec3(2.0)) * 4.0;
    light = mix(daylight, moonlight * 1.45, night);
    light += lamp(vec3(1.35, 2.1, -2.1), vec3(.24, .65, .56), .8);
  } else {
    vec3 ambientLight = mix(vec3(.35, .38, .36), vec3(.11, .16, .22), night);
    // Ground and wall proximity give the block corners a soft contact shadow.
    float wallContact = smoothstep(0.0, .65, worldPosition.z + 3.5);
    float floorContact = smoothstep(0.0, .55, worldPosition.y);
    float contact = .88 + .12 * max(wallContact, floorContact);
    // Broad contact shadows ground the furniture, with soft falloff on the floor.
    float floorMask = 1.0 - smoothstep(.15, .55, worldPosition.y);
    float bed = exp(-pow(length((worldPosition.xz - vec2(-2.35,-1.85)) / vec2(1.25,1.6)), 4.0));
    float desk = exp(-pow(length((worldPosition.xz - vec2(1.8,-2.4)) / vec2(2.0,1.0)), 4.0));
    float table = exp(-pow(length((worldPosition.xz - vec2(-.8,1.85)) / vec2(.9,.65)), 4.0));
    contact *= 1.0 - floorMask * max(bed * .34, max(desk * .24, table * .32));
    float adjacentWall = normal.z > .5 ? worldPosition.x + 4.0 : normal.x > .5 ? worldPosition.z + 3.5 : 2.0;
    float cornerShade = .78 + .22 * smoothstep(0.0, 1.3, adjacentWall);
    light = ambientLight * ambientOcclusion * contact * cornerShade * (.86 + .14 * max(normal.y, 0.0));
    light += max(dot(normalize(surfaceNormal), sunDirection), 0.0) * sunlight()
      * mix(vec3(1.4, 1.18, .86), vec3(.22, .32, .46), night);
    light += lamp(vec3(2.7, 3.0, -2.1), vec3(1.0, .68, .36), mix(.8, 2.2, night));
    light += lamp(vec3(-.85, 1.55, -2.75), vec3(1.0, .64, .32), mix(.6, 1.7, night));
    light += lamp(vec3(1.35, 2.1, -2.1), vec3(.24, .65, .56), 1.8);
    // Warm floor bounce preserves the texture in the unlit faces.
    light += vec3(.14, .075, .025) * (1.0 - night * .7) * max(-surfaceNormal.y, 0.0);
  }
  // Warm reflected daylight keeps the chair's deepest contact shadows readable.
  // Restrict the lift to wood around its base; brighter surfaces keep their bake.
  if (id <= 1.0 && night < 1.0) {
    vec3 chairDistance = abs(worldPosition - vec3(${LAPTOP_BASE.x.toFixed(2)}, .40, -.55)) / vec3(.70, .57, .70);
    float chair = 1.0 - smoothstep(.80, 1.0, max(chairDistance.x, max(chairDistance.y, chairDistance.z)));
    light += max(vec3(.22, .17, .115) - light, vec3(0.0)) * chair * (1.0 - night);
  }
  vec3 result = base * light;
  if (plush) {
    float grazing = pow(1.0-abs(dot(normalize(eye-worldPosition),normal)), 3.0);
    result += base * (.13 + grazing * .30) * mix(vec3(.85,.9,.8),vec3(.5,.65,.85),night);
  }
  result *= mix(mix(vec3(1.12,.93,.88), vec3(.94,.90,1.13), smoothstep(-3.0,3.0,worldPosition.x)), vec3(1.0), night);
  if (emissive > 0.0) result += base * emissive * 1.5;
  if (emissive < -.5) {
    // Preserve the supplied file: rotate its sampling 90 degrees counterclockwise.
    vec2 screenUv = (vec2(1.0-textureUv.x, textureUv.y)-.5)*wallpaperFit+.5;
    color = vec4(texture(wallpaper, vec2(1.0-screenUv.y, screenUv.x)).rgb, 1.0);
    return;
  }
  color = vec4(pow(filmic(result), vec3(1.0 / 2.2)), 1.0);
}`

const depthVertexSource = `#version 300 es
layout(location=0) in vec3 position;
uniform mat4 viewProjection;
void main() { gl_Position = viewProjection * vec4(position, 1.0); }`
const depthFragmentSource = `#version 300 es
precision mediump float;
void main() {}`
const postVertexSource = `#version 300 es
out vec2 uv;
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  uv = corner;
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`
const postFragmentSource = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D sceneColor;
uniform sampler2D sceneDepth;
uniform sampler2D shadowMap;
uniform mat4 lightProjection;
uniform vec3 eye;
uniform vec3 cameraForward;
uniform vec3 cameraRight;
uniform vec3 cameraUp;
uniform vec2 resolution;
uniform float night;
out vec4 color;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
}
// The backdrop and open window share this sky and its cool ambient palette.
vec3 sky(vec2 point, vec3 direction) {
  vec3 cream = mix(vec3(1.0,.91,.77), vec3(.98,.72,.65), smoothstep(0.0,.5,point.y));
  cream = mix(cream, vec3(.72,.65,.85), smoothstep(.45,1.0,point.y));
  if (night <= 0.0) return cream;
  // World-space coordinates keep the stars in place while the camera orbits.
  vec2 p = direction.xz / (1.0 + abs(direction.y));
  // Place the diagonal galactic plane above the room in the opening view.
  vec2 galaxy = vec2(dot(p, normalize(vec2(1.0, .48))), (p.y - p.x * .48 + .46) / 1.11);
  float cloud = noise(galaxy * vec2(7.0, 19.0)) * .5
    + noise(galaxy * vec2(19.0, 43.0) + 12.3) * .3
    + noise(galaxy * vec2(53.0, 97.0) + 31.7) * .2;
  float crossBand = galaxy.y + (noise(vec2(galaxy.x * 9.0, 4.2)) - .5) * .045;
  float halo = exp(-pow(crossBand * 5.0, 2.0));
  float band = exp(-pow(crossBand * 12.0, 2.0));
  float core = exp(-pow((galaxy.x + .48) * 3.2, 2.0));
  // A broken, winding dust lane gives the glow depth instead of a flat stripe.
  float lane = crossBand + .012 + (noise(vec2(galaxy.x * 23.0, 8.1)) - .5) * .035;
  float dust = exp(-pow(lane * 65.0, 2.0)) * (.45 + cloud * .45);
  float clouds = band * (.28 + cloud * cloud * 1.7) * (1.0 - dust * .85);
  vec3 stars = mix(vec3(.065, .10, .16), vec3(.15, .21, .28), clamp(.5 - direction.y * .65, 0.0, 1.0));
  stars += halo * vec3(.027, .035, .065);
  stars += clouds * mix(vec3(.17, .20, .29), vec3(.29, .25, .24), core * .7);
  stars *= 1.0 - band * dust * .18;
  for (int layer = 0; layer < 3; layer++) {
    float scale = layer == 0 ? 270.0 : layer == 1 ? 135.0 : 65.0;
    vec2 cell = floor(p * scale);
    vec2 center = vec2(hash(cell), hash(cell + 41.7));
    vec2 delta = fract(p * scale) - center;
    float radius = length(delta);
    float selected = step(layer == 0 ? .985 - band * .13 : layer == 1 ? .982 : .993, hash(cell + 13.2));
    float starCore = 1.0 - smoothstep(.018, .12, radius);
    float glow = exp(-radius * 9.0) * (layer == 0 ? .12 : .32);
    float brightness = layer == 0 ? .24 : .58;
    stars += selected * (starCore + glow) * brightness * mix(vec3(.6,.78,1.0), vec3(1.0,.87,.66), hash(cell+3.1));
  }
  return mix(cream, stars, night);
}
void main() {
  vec3 original = texture(sceneColor, uv).rgb;
  // Edge-aware reconstruction reduces stair-stepping without blurring the materials.
  vec2 texel = 1.0 / resolution;
  vec3 n = texture(sceneColor, uv + vec2(0.0, texel.y)).rgb;
  vec3 s = texture(sceneColor, uv - vec2(0.0, texel.y)).rgb;
  vec3 e = texture(sceneColor, uv + vec2(texel.x, 0.0)).rgb;
  vec3 w = texture(sceneColor, uv - vec2(texel.x, 0.0)).rgb;
  float edge = max(length(n-s), length(e-w));
  original = mix(original, (original * 4.0 + n + s + e + w) / 8.0, smoothstep(.12, .4, edge));
  vec3 bloom = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float angle = float(i) * 2.399963;
    vec2 offset = vec2(cos(angle), sin(angle)) * (3.0 + float(i) * 2.1) / resolution;
    vec3 sampleColor = texture(sceneColor, uv + offset).rgb;
    bloom += (texture(sceneDepth, uv + offset).r < .99999 ? 1.0 : 0.0) * sampleColor * smoothstep(.73, .99, max(sampleColor.r, max(sampleColor.g, sampleColor.b)));
  }
  vec2 plane = (uv * 2.0 - 1.0) * .41421356;
  plane.x *= resolution.x / resolution.y;
  vec3 direction = normalize(cameraForward + cameraRight * plane.x + cameraUp * plane.y);
  float depth = texture(sceneDepth, uv).r * 2.0 - 1.0;
  if (depth >= 1.0) {
    original = sky(uv, direction);
    if (direction.y < -.001) {
      vec3 ground = eye + direction * ((-1.82-eye.y) / direction.y);
      vec2 outside = max(abs(ground.xz)-vec2(5.3,4.65),vec2(0.0));
      float shadow = exp(-dot(outside,outside)*1.5);
      original *= 1.0-shadow*mix(.18,.12,night);
    }
  }
  // Keep the room clear: coarse ray-marched shafts introduced visible bands.
  vec3 result = original + (depth < 1.0 ? 1.0 : 0.0) * bloom / 12.0 * .10;
  float vignette = 1.0 - smoothstep(.12, .85, distance(uv, vec2(.5)));
  result *= .98 + .02 * vignette;
  color = vec4(result, 1.0);
}`

/** A self-contained, on-demand WebGL scene. Resources belong to this room instance. */
type PreparedMesh = {
  room: ReturnType<typeof createRoomGeometry>
  terrain: ReturnType<typeof createRoomTerrain>
  objects: (RoomObjectGeometry | null)[]
}

// Terminating the one-shot worker also releases its temporary geometry arrays.
// Unsupported or blocked workers fall back to the same generators on the main thread.
export async function prepareRoomMesh(signal: AbortSignal): Promise<PreparedMesh | undefined> {
  if (signal.aborted || typeof Worker === 'undefined') return
  let worker: Worker
  try {
    worker = new Worker(new URL('./roomMesh.worker.ts', import.meta.url), { type: 'module' })
  } catch { return }
  return new Promise(resolve => {
    const cancel = () => finish()
    const timeout = window.setTimeout(cancel, 3000)
    function finish(mesh?: PreparedMesh) {
      window.clearTimeout(timeout)
      signal.removeEventListener('abort', cancel)
      worker.terminate()
      resolve(mesh)
    }
    signal.addEventListener('abort', cancel)
    worker.onerror = event => { event.preventDefault(); cancel() }
    worker.onmessageerror = cancel
    worker.onmessage = event => finish(event.data)
  })
}

export function createPersonalRoom(canvas: HTMLCanvasElement, options: RoomOptions, prepared?: PreparedMesh): RoomRenderer {
  const context = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' })
  if (!context) throw new Error('WebGL 2 is unavailable')
  const gl = context
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const resources: (() => void)[] = []
  let disposed = false
  let frame = 0

  function dispose() {
    if (disposed) return
    disposed = true
    cancelFrame(frame)
    resources.splice(0).reverse().forEach(release => release())
    canvas.width = canvas.height = 0
    if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  function shaderProgram(vertex: string, fragment: string) {
    const program = gl.createProgram()
    if (!program) throw new Error('Unable to allocate a shader program')
    resources.push(() => gl.deleteProgram(program))
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)
      if (!shader) throw new Error('Unable to allocate a shader')
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader)
        gl.deleteShader(shader)
        throw new Error(message ?? 'Unable to compile room shader')
      }
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Unable to link room shader')
    return program
  }
  function texture() {
    const value = gl.createTexture()
    if (!value) throw new Error('Unable to allocate room texture')
    resources.push(() => gl.deleteTexture(value))
    gl.bindTexture(gl.TEXTURE_2D, value)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return value
  }
  function framebuffer() {
    const value = gl.createFramebuffer()
    if (!value) throw new Error('Unable to allocate room framebuffer')
    resources.push(() => gl.deleteFramebuffer(value))
    return value
  }
  function uploadMesh(vertices: Float32Array, lighting?: { lightUvs: Float32Array; indices: Uint32Array }) {
    const vao = gl.createVertexArray()
    const buffer = gl.createBuffer()
    if (vao) resources.push(() => gl.deleteVertexArray(vao))
    if (buffer) resources.push(() => gl.deleteBuffer(buffer))
    if (!vao || !buffer) throw new Error('Unable to allocate room geometry')
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
    const attributes = [[3, 0], [3, 3], [2, 6], [1, 8], [1, 9], [1, 10]]
    attributes.forEach(([size, offset], location) => {
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 44, offset * 4)
    })
    if (!lighting) return { vao, count: vertices.length / 11 }
    const elements = gl.createBuffer()
    if (!elements) throw new Error('Unable to allocate room indices')
    resources.push(() => gl.deleteBuffer(elements))
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, lighting.indices, gl.STATIC_DRAW)
    const lightBuffer = gl.createBuffer()
    if (!lightBuffer) throw new Error('Unable to allocate lightmap coordinates')
    resources.push(() => gl.deleteBuffer(lightBuffer))
    gl.bindBuffer(gl.ARRAY_BUFFER, lightBuffer)
    // Only the scene pass uses this attribute. Shadow-only indices are drawn
    // with a position-only shader, so no extra roof UVs are needed.
    gl.bufferData(gl.ARRAY_BUFFER, lighting.lightUvs, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(6)
    gl.vertexAttribPointer(6, 2, gl.FLOAT, false, 8, 0)
    return { vao, count: lighting.indices.length }
  }
  const locations = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>()
  function uniform(program: WebGLProgram, name: string) {
    let cache = locations.get(program)
    if (!cache) locations.set(program, cache = new Map())
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name))
    return cache.get(name) ?? null
  }
  function matrix(program: WebGLProgram, name: string, value: Float32Array) {
    gl.uniformMatrix4fv(uniform(program, name), false, value)
  }
  function vector(program: WebGLProgram, name: string, value: Vector3) {
    gl.uniform3fv(uniform(program, name), value)
  }
  function scalar(program: WebGLProgram, name: string, value: number) {
    gl.uniform1f(uniform(program, name), value)
  }
  function bindTexture(program: WebGLProgram, name: string, value: WebGLTexture, unit: number) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, value)
    gl.uniform1i(uniform(program, name), unit)
  }

  try {
    const sceneProgram = shaderProgram(vertexSource, fragmentSource)
    const shadowProgram = shaderProgram(depthVertexSource, depthFragmentSource)
    const postProgram = shaderProgram(postVertexSource, postFragmentSource)
    const { vertices, visibleVertexCount, indices, lightUvs, atlas: materialAtlas } = prepared?.room ?? createRoomGeometry()
    const mesh = uploadMesh(vertices, { indices, lightUvs })
    const terrain = prepared?.terrain ?? createRoomTerrain()
    const terrainMesh = uploadMesh(terrain.vertices)
    const objects = ROOM_HOTSPOTS.map((hotspot, index) => {
      const renderer = createRoomObjectRenderer(gl, prepared?.objects[index] ?? hotspot.createGeometry(), requestDraw)
      resources.push(renderer.dispose)
      return { hotspot, renderer }
    })
    const terrainAtlas = texture()
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, terrain.atlas)
    const atlas = texture()
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, materialAtlas)
    const shadowTexture = texture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null)
    const shadowBuffer = framebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTexture, 0)
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Unable to render room shadows')

    const lightProjection = multiply(orthographic(), lookAt(SUN, [0, 1, 0]))
    gl.enable(gl.DEPTH_TEST)
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.useProgram(shadowProgram)
    matrix(shadowProgram, 'viewProjection', lightProjection)
    gl.bindVertexArray(mesh.vao)
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0)
    gl.bindVertexArray(terrainMesh.vao)
    gl.drawArrays(gl.TRIANGLES, 0, terrainMesh.count)
    // Object programs have a sampler on unit zero. Sampling the attached
    // depth texture would invalidate their draws even with labels disabled.
    gl.bindTexture(gl.TEXTURE_2D, atlas)
    for (const { hotspot, renderer } of objects) renderer.draw(lightProjection, hotspot.position, hotspot.scale, 0, 0, SUN, false)

    const dayLighting = texture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128,128,128,255]))
    const nightLighting = texture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128,128,128,255]))
    const wallpaper = texture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([85,155,220,255]))
    let wallpaperFit: [number, number] = [1, 1]
    let targets: ReturnType<typeof createTargets> | null = null
    function createTargets() {
      const textures: WebGLTexture[] = []
      const buffers: WebGLFramebuffer[] = []
      const samples: WebGLRenderbuffer[] = []
      const dispose = () => {
        textures.forEach(value => gl.deleteTexture(value))
        buffers.forEach(value => gl.deleteFramebuffer(value))
        samples.forEach(value => gl.deleteRenderbuffer(value))
      }
      try {
        for (let i = 0; i < 2; i++) {
          const texture = gl.createTexture()
          if (!texture) throw new Error('Unable to allocate scene texture')
          textures.push(texture)
          gl.bindTexture(gl.TEXTURE_2D, texture)
          const filter = i === 0 ? gl.LINEAR : gl.NEAREST
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

          const framebuffer = gl.createFramebuffer()
          if (!framebuffer) throw new Error('Unable to allocate scene framebuffer')
          buffers.push(framebuffer)
          const renderbuffer = gl.createRenderbuffer()
          if (!renderbuffer) throw new Error('Unable to allocate antialiasing buffer')
          samples.push(renderbuffer)
        }
        return {
          sceneTexture: textures[0], sceneDepth: textures[1],
          sceneBuffer: buffers[0], multisampleBuffer: buffers[1],
          colorSamples: samples[0], depthSamples: samples[1], dispose,
        }
      } catch (error) {
        dispose()
        throw error
      }
    }
    let idleRelease: number | undefined
    function releaseTargets() {
      window.clearTimeout(idleRelease)
      idleRelease = undefined
      targets?.dispose()
      targets = null
    }
    resources.push(releaseTargets)
    const colorCounts = Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES) as Int32Array)
    const depthCounts = Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, gl.SAMPLES) as Int32Array)
    const samples = Math.max(0, ...colorCounts.filter(n => n <= 4 && depthCounts.includes(n)))
    let width = 0
    let height = 0
    let azimuth = .64
    let elevation = .53
    let radius = 18
    let lighting: RoomLighting = 'sunset'
    let nightBlend = 0
    let lightingTransition: { from: number; to: number; start: number } | null = null
    let laptopOpen = false
    let bakedReady = 0
    let lightingSettled = false
    let firstFrame = true
    let squishStart = -10000
    let viewProjection = new Float32Array(16)
    let transition: { start: number; from: Camera; to: Camera; opening: boolean } | null = null
    let camera: Camera = orbitCamera()

    function orbitCamera(): Camera {
      const aspect = Math.max(.3, canvas.clientWidth / Math.max(1, canvas.clientHeight))
      const distance = radius * Math.max(1, 1.04 / aspect)
      const target: Vector3 = [0, .5, -.1]
      return {
        eye: [distance * Math.sin(azimuth) * Math.cos(elevation), target[1] + distance * Math.sin(elevation), distance * Math.cos(azimuth) * Math.cos(elevation)],
        target,
      }
    }
    function deskCamera(): Camera {
      const { clientWidth, clientHeight } = canvas
      const fitWidth = clientWidth * .88 * LAPTOP_SCREEN.height / LAPTOP_SCREEN.width
      // On phones, frame a readable slice of the display with the keyboard below.
      const readableHeight = Math.min(420, clientHeight * .56)
      const screenHeight = Math.max(1, Math.min(clientHeight * .72, clientHeight - 112, Math.max(fitWidth, readableHeight)))
      const distance = LAPTOP_SCREEN.height * clientHeight / (2 * HALF_FOV_TAN * screenHeight)
      return { eye: [LAPTOP[0], LAPTOP[1], LAPTOP[2] + distance], target: LAPTOP }
    }
    function positionLibrary() {
      const { x, y, z, width: w, height: h } = LAPTOP_SCREEN
      const topLeft = project([x - w / 2, y + h / 2, z], viewProjection)
      const bottomRight = project([x + w / 2, y - h / 2, z], viewProjection)
      const left = Math.max(0, (.5 + topLeft[0] / 2) * canvas.clientWidth)
      const right = Math.min(canvas.clientWidth, (.5 + bottomRight[0] / 2) * canvas.clientWidth)
      const top = (.5 - topLeft[1] / 2) * canvas.clientHeight
      const bottom = (.5 - bottomRight[1] / 2) * canvas.clientHeight
      options.onScreenBounds?.(left, top, right - left, bottom - top)
    }
    function requestDraw() {
      // The loading overlay hides the canvas until lighting resolves or times out.
      if (disposed || frame || document.hidden || !lightingSettled) return
      window.clearTimeout(idleRelease)
      frame = requestFrame(draw)
    }
    function prepareTargets() {
      const pixelBudget = laptopOpen ? 8_000_000 : 3_200_000
      const pixelRatio = Math.min(
        Math.max(window.devicePixelRatio || 1, laptopOpen ? 1.5 : 1),
        laptopOpen ? 2.5 : 2,
        Math.sqrt(pixelBudget / Math.max(1, canvas.clientWidth * canvas.clientHeight)),
      )
      const nextWidth = Math.max(1, Math.round(canvas.clientWidth * pixelRatio))
      const nextHeight = Math.max(1, Math.round(canvas.clientHeight * pixelRatio))
      const sizeChanged = width !== nextWidth || height !== nextHeight
      if (targets && !sizeChanged) return targets
      targets ??= createTargets()
      const { sceneTexture, sceneDepth, sceneBuffer, multisampleBuffer, colorSamples, depthSamples } = targets
      if (sizeChanged) {
        width = canvas.width = nextWidth
        height = canvas.height = nextHeight
      }
      gl.bindTexture(gl.TEXTURE_2D, sceneTexture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.bindTexture(gl.TEXTURE_2D, sceneDepth)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, width, height, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneBuffer)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTexture, 0)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sceneDepth, 0)
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Unable to render room lighting')
      gl.bindFramebuffer(gl.FRAMEBUFFER, multisampleBuffer)
      for (const [buffer, format, attachment] of [[colorSamples, gl.RGBA8, gl.COLOR_ATTACHMENT0], [depthSamples, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]] as const) {
        gl.bindRenderbuffer(gl.RENDERBUFFER, buffer)
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, buffer)
      }
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Unable to render antialiased room')
      if (sizeChanged) {
        if (transition) transition.to = laptopOpen ? deskCamera() : orbitCamera()
        else camera = laptopOpen ? deskCamera() : orbitCamera()
      }
      return targets
    }
    function draw(now: number) {
      frame = 0
      if (disposed || document.hidden) return
      try {
        const { sceneTexture, sceneDepth, sceneBuffer, multisampleBuffer } = prepareTargets()
        let completed = false
        if (transition) {
          const elapsed = now - transition.start
          const progress = motion.matches ? 1 : clamp(elapsed / 1650, 0, 1)
          const eased = progress * progress * (3 - 2 * progress)
          camera = { eye: mix(transition.from.eye, transition.to.eye, eased), target: mix(transition.from.target, transition.to.target, eased) }
          if (progress === 1) {
            completed = transition.opening
            transition = null
          }
        }
        if (lightingTransition) {
          const progress = motion.matches ? 1 : clamp((now - lightingTransition.start) / 650, 0, 1)
          const eased = progress * progress * (3 - 2 * progress)
          nightBlend = lightingTransition.from + (lightingTransition.to - lightingTransition.from) * eased
          if (progress === 1) lightingTransition = null
        }
        const night = nightBlend
        viewProjection = multiply(perspective(width / height), lookAt(camera.eye, camera.target))
        gl.bindFramebuffer(gl.FRAMEBUFFER, multisampleBuffer)
        gl.viewport(0, 0, width, height)
        gl.enable(gl.DEPTH_TEST)
        gl.clearColor(night ? .12 : .95, night ? .17 : .92, night ? .27 : .86, 1)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.useProgram(sceneProgram)
        matrix(sceneProgram, 'viewProjection', viewProjection)
        matrix(sceneProgram, 'lightProjection', lightProjection)
        vector(sceneProgram, 'sunDirection', normalize(subtract(SUN, [0, 1, 0])))
        vector(sceneProgram, 'eye', camera.eye)
        scalar(sceneProgram, 'night', night)
        bindTexture(sceneProgram, 'wallpaper', wallpaper, 4)
        gl.uniform2f(uniform(sceneProgram, 'wallpaperFit'), ...wallpaperFit)
        const squishAge = (now - squishStart) / 1000
        scalar(sceneProgram, 'squish', motion.matches ? 0 : Math.exp(-squishAge * 5) * Math.sin(squishAge * 19))
        scalar(sceneProgram, 'bakedReady', bakedReady)
        bindTexture(sceneProgram, 'dayLighting', dayLighting, 2)
        bindTexture(sceneProgram, 'nightLighting', nightLighting, 3)
        bindTexture(sceneProgram, 'atlas', atlas, 0)
        bindTexture(sceneProgram, 'shadowMap', shadowTexture, 1)
        gl.bindVertexArray(mesh.vao)
        gl.drawElements(gl.TRIANGLES, visibleVertexCount, gl.UNSIGNED_INT, 0)
        scalar(sceneProgram, 'bakedReady', 0)
        bindTexture(sceneProgram, 'atlas', terrainAtlas, 0)
        gl.bindVertexArray(terrainMesh.vao)
        gl.drawArrays(gl.TRIANGLES, 0, terrainMesh.count)
        for (const { hotspot, renderer } of objects) renderer.draw(viewProjection, hotspot.position, hotspot.scale, 0, night, camera.eye)

        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, multisampleBuffer)
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sceneBuffer)
        gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST)
        gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT])
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.disable(gl.DEPTH_TEST)
        gl.useProgram(postProgram)
        bindTexture(postProgram, 'sceneColor', sceneTexture, 0)
        bindTexture(postProgram, 'sceneDepth', sceneDepth, 1)
        bindTexture(postProgram, 'shadowMap', shadowTexture, 2)
        matrix(postProgram, 'lightProjection', lightProjection)
        vector(postProgram, 'eye', camera.eye)
        const forward = normalize(subtract(camera.target, camera.eye))
        const right = normalize(cross(forward, [0, 1, 0]))
        vector(postProgram, 'cameraForward', forward)
        vector(postProgram, 'cameraRight', right)
        vector(postProgram, 'cameraUp', cross(right, forward))
        gl.uniform2f(uniform(postProgram, 'resolution'), width, height)
        scalar(postProgram, 'night', night)
        gl.bindVertexArray(null)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        if (!laptopOpen) {
          const plush = project([-2.18, 1.80, -1.25], viewProjection)
          options.onPlushPosition?.((plush[0] * .5 + .5) * canvas.clientWidth, (.5 - plush[1] * .5) * canvas.clientHeight)
          const projected = project(LAPTOP, viewProjection)
          options.onLaptopPosition?.((projected[0] * .5 + .5) * canvas.clientWidth, (.5 - projected[1] * .5) * canvas.clientHeight)
          for (const hotspot of ROOM_HOTSPOTS) {
            const bounds = hotspotBounds(hotspot)
            options.onHotspotPosition?.(hotspot.id, bounds.x, bounds.y, bounds.width, bounds.height, bounds.visible && !transition)
          }
        } else if (!transition) positionLibrary()
        if (firstFrame && lightingSettled) {
          firstFrame = false
          options.onReady()
        }
        if (completed) options.onLaptop()
        if (transition || lightingTransition || now - squishStart < 1400) requestDraw()
        // Keep the composited frame, not the offscreen attachments. Allow short
        // pauses between drag events without reallocating the targets.
        else if (laptopOpen) releaseTargets()
        else idleRelease = window.setTimeout(releaseTargets, 500)
      } catch {
        dispose()
        options.onError()
      }
    }
    function approachLaptop() {
      if (laptopOpen || disposed) return
      laptopOpen = true
      transition = { start: performance.now(), from: camera, to: deskCamera(), opening: true }
      options.onApproach?.()
      requestDraw()
    }
    function leaveLaptop() {
      if (!laptopOpen || disposed) return
      laptopOpen = false
      transition = { start: performance.now(), from: camera, to: orbitCamera(), opening: false }
      requestDraw()
    }

    const pointers = new Map<number, { x: number; y: number; startX: number; startY: number; dragged: boolean }>()
    let pinching = false
    let pinchDistance = 0
    function pointerDown(event: PointerEvent) {
      if (laptopOpen || transition || event.button > 0) return
      canvas.setPointerCapture(event.pointerId)
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, dragged: false })
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        pinchDistance = Math.hypot(a.x - b.x, a.y - b.y)
        pinching = true
      }
    }
    function pointerMove(event: PointerEvent) {
      const pointer = pointers.get(event.pointerId)
      if (!pointer && !laptopOpen && !transition) {
        const hit = hitsHotspot(event)
        canvas.style.cursor = hit || hitsLaptop(event) ? 'pointer' : 'grab'
      }
      if (!pointer || laptopOpen || transition) return
      const deltaX = event.clientX - pointer.x
      const deltaY = event.clientY - pointer.y
      pointer.x = event.clientX
      pointer.y = event.clientY
      if (Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY) >= 7) pointer.dragged = true
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        const distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
        radius = clamp(radius * pinchDistance / distance, 11, 20)
        pinchDistance = distance
      } else {
        azimuth = clamp(azimuth - deltaX * .005, .12, 1.30)
        elevation = clamp(elevation + deltaY * .004, .2, 1.05)
      }
      camera = orbitCamera()
      requestDraw()
    }
    function hitsLaptop(event: PointerEvent) {
      const bounds = canvas.getBoundingClientRect()
      const base = LAPTOP_BASE
      const points = []
      // Include the lid and the near edge of the keyboard from any orbit angle.
      for (const x of [base.x - base.width / 2, base.x + base.width / 2]) {
        points.push(project([x, LAPTOP_SCREEN.y + LAPTOP_SCREEN.height / 2, LAPTOP_SCREEN.z], viewProjection))
        for (const z of [base.z - base.depth / 2, base.z + base.depth / 2]) {
          points.push(project([x, base.y, z], viewProjection))
        }
      }
      const xs = points.map(p => (.5 + p[0] / 2) * bounds.width)
      const ys = points.map(p => (.5 - p[1] / 2) * bounds.height)
      const x = event.clientX - bounds.left
      const y = event.clientY - bounds.top
      const slop = event.pointerType === 'touch' ? 9 : 3
      return x >= Math.min(...xs) - slop && x <= Math.max(...xs) + slop
        && y >= Math.min(...ys) - slop && y <= Math.max(...ys) + slop
    }
    function hotspotBounds(hotspot: typeof ROOM_HOTSPOTS[number]) {
      const points: Vector3[] = []
      for (const x of [hotspot.min[0], hotspot.max[0]]) {
        for (const y of [hotspot.min[1], hotspot.max[1]]) {
          for (const z of [hotspot.min[2], hotspot.max[2]]) points.push(project([x,y,z], viewProjection))
        }
      }
      const xs = points.map(p => (.5 + p[0] / 2) * canvas.clientWidth)
      const ys = points.map(p => (.5 - p[1] / 2) * canvas.clientHeight)
      const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys)
      return {
        x: (left + right) / 2, y: (top + bottom) / 2,
        width: Math.max(44, right - left), height: Math.max(44, bottom - top),
        projectedWidth: right - left, projectedHeight: bottom - top,
        visible: points.every(p => p[2] >= -1 && p[2] <= 1) && right >= 0 && left <= canvas.clientWidth && bottom >= 0 && top <= canvas.clientHeight,
      }
    }
    function hitsHotspot(event: PointerEvent): RoomHotspotId | null {
      const rect = canvas.getBoundingClientRect()
      const x = event.clientX - rect.left, y = event.clientY - rect.top
      const slop = event.pointerType === 'touch' ? 5 : 0
      const hits = ROOM_HOTSPOTS.map(hotspot => {
        const bounds = hotspotBounds(hotspot)
        const dx = Math.abs(x-bounds.x), dy = Math.abs(y-bounds.y)
        return { hotspot, bounds, dx, dy, direct: dx <= bounds.projectedWidth/2 && dy <= bounds.projectedHeight/2 }
      }).filter(hit => hit.bounds.visible && hit.dx <= hit.bounds.width/2+slop && hit.dy <= hit.bounds.height/2+slop)
      // Actual silhouettes win over expanded touch targets on a crowded mobile desk.
      hits.sort((a,b) => Number(b.direct)-Number(a.direct) || (a.direct
        ? project([...a.hotspot.anchor], viewProjection)[2]-project([...b.hotspot.anchor], viewProjection)[2]
        : Math.hypot(a.dx,a.dy)-Math.hypot(b.dx,b.dy)))
      return hits[0]?.hotspot.id ?? null
    }
    function pointerLeave() {
      canvas.style.cursor = ''
    }
    function pointerUp(event: PointerEvent) {
      const pointer = pointers.get(event.pointerId)
      if (!pointer) return
      pointers.delete(event.pointerId)
      const wasClick = !pinching && !pointer.dragged && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) < 7
      if (pointers.size === 0) pinching = false
      if (wasClick && event.type === 'pointerup' && !laptopOpen && !transition) {
        const hit = hitsHotspot(event)
        if (hit) options.onHotspot?.(hit)
        else if (hitsLaptop(event)) approachLaptop()
      }
    }
    function wheel(event: WheelEvent) {
      event.preventDefault()
      if (laptopOpen || transition) return
      radius = clamp(radius * Math.exp(event.deltaY * .001), 11, 20)
      camera = orbitCamera()
      requestDraw()
    }
    function contextLost() {
      dispose()
      options.onError()
    }
    function visibilityChanged() {
      if (document.hidden) {
        cancelFrame(frame)
        frame = 0
        releaseTargets()
      } else requestDraw()
    }
    const observer = new ResizeObserver(requestDraw)
    observer.observe(canvas)
    canvas.addEventListener('pointerdown', pointerDown)
    canvas.addEventListener('pointermove', pointerMove)
    canvas.addEventListener('pointerleave', pointerLeave)
    canvas.addEventListener('pointerup', pointerUp)
    canvas.addEventListener('pointercancel', pointerUp)
    canvas.addEventListener('lostpointercapture', pointerUp)
    canvas.addEventListener('wheel', wheel, { passive: false })
    canvas.addEventListener('webglcontextlost', contextLost)
    document.addEventListener('visibilitychange', visibilityChanged)
    resources.push(() => {
      observer.disconnect()
      canvas.removeEventListener('pointerdown', pointerDown)
      canvas.removeEventListener('pointermove', pointerMove)
      canvas.removeEventListener('pointerleave', pointerLeave)
      canvas.removeEventListener('pointerup', pointerUp)
      canvas.removeEventListener('pointercancel', pointerUp)
      canvas.removeEventListener('lostpointercapture', pointerUp)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('webglcontextlost', contextLost)
      document.removeEventListener('visibilitychange', visibilityChanged)
    })
    const abort = new AbortController()
    const lightingTimeout = window.setTimeout(() => {
      if (!disposed && !lightingSettled) { lightingSettled = true; requestDraw() }
    }, 8000)
    resources.push(() => { abort.abort(); window.clearTimeout(lightingTimeout) })
    async function loadTexture(url: string, target: WebGLTexture) {
      const response = await fetch(url, { signal: abort.signal })
      if (!response.ok) throw new Error('Unable to load room texture')
      const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' })
      try {
        if (disposed) return
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, target)
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        return { width: bitmap.width, height: bitmap.height }
      } finally {
        bitmap.close()
      }
    }
    void loadTexture(wallpaperUrl, wallpaper).then(size => {
      if (disposed || !size) return
      const imageAspect = size.height / size.width
      const screenAspect = LAPTOP_SCREEN.width / LAPTOP_SCREEN.height
      wallpaperFit = imageAspect > screenAspect ? [screenAspect / imageAspect, 1] : [1, imageAspect / screenAspect]
      requestDraw()
    }).catch(() => { /* Keep a lit blue display if the wallpaper cannot load. */ })
    void Promise.all([loadTexture(dayLightingUrl, dayLighting), loadTexture(nightLightingUrl, nightLighting)])
      .then(() => { if (!disposed) { window.clearTimeout(lightingTimeout); bakedReady = roomLighting.vertices === visibleVertexCount ? 1 : 0; lightingSettled = true; requestDraw() } })
      .catch(() => { window.clearTimeout(lightingTimeout); if (!disposed) { lightingSettled = true; requestDraw() } })
    requestDraw()
    return {
      beginPointer: pointerDown,
      approachLaptop,
      squish() { squishStart = performance.now(); requestDraw() },
      leaveLaptop,
      setLighting(mode) {
        if (lighting === mode || disposed) return
        lighting = mode
        lightingTransition = { from: nightBlend, to: mode === 'night' ? 1 : 0, start: performance.now() }
        requestDraw()
      },
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}
