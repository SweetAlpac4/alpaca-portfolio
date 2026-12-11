import { createRoomGeometry, LAPTOP_BASE, LAPTOP_SCREEN } from './roomGeometry'

export type RoomLighting = 'sunset' | 'night'
export type RoomRenderer = {
  approachLaptop: () => void
  leaveLaptop: () => void
  setLighting: (mode: RoomLighting) => void
  dispose: () => void
}

type RoomOptions = {
  onLaptop: () => void
  onApproach?: () => void
  onReady: () => void
  onError: () => void
  onLaptopPosition?: (x: number, y: number) => void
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
uniform mat4 viewProjection;
uniform mat4 lightProjection;
out vec3 worldPosition;
out vec3 surfaceNormal;
out vec2 textureUv;
out float textureTile;
out float ambientOcclusion;
out float emissive;
out vec4 shadowPosition;
void main() {
  worldPosition = position;
  surfaceNormal = normal;
  textureUv = uv;
  textureTile = tile;
  ambientOcclusion = ambient;
  emissive = emission;
  shadowPosition = lightProjection * vec4(position, 1.0);
  gl_Position = viewProjection * vec4(position, 1.0);
}`

const fragmentSource = `#version 300 es
precision highp float;
in vec3 worldPosition;
in vec3 surfaceNormal;
in vec2 textureUv;
in float textureTile;
in float ambientOcclusion;
in float emissive;
in vec4 shadowPosition;
uniform sampler2D atlas;
uniform sampler2D shadowMap;
uniform vec3 sunDirection;
uniform vec3 eye;
uniform float night;
uniform float boot;
out vec4 color;

float sunlight() {
  vec3 coordinate = shadowPosition.xyz / shadowPosition.w * .5 + .5;
  if (any(lessThan(coordinate, vec3(0.0))) || any(greaterThan(coordinate, vec3(1.0)))) return 0.0;
  float bias = max(.0011 * (1.0 - dot(surfaceNormal, sunDirection)), .0003);
  float visibility = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float depth = texture(shadowMap, coordinate.xy + vec2(float(x), float(y)) / 2048.0).r;
      visibility += step(coordinate.z - bias, depth);
    }
  }
  return visibility / 9.0;
}
vec3 lamp(vec3 position, vec3 hue, float intensity) {
  vec3 direction = position - worldPosition;
  float attenuation = 1.0 / (1.0 + dot(direction, direction) * .9);
  return hue * intensity * attenuation * max(dot(surfaceNormal, normalize(direction)), .06);
}
vec3 filmic(vec3 value) {
  return clamp((value * (2.51 * value + .03)) / (value * (2.43 * value + .59) + .14), 0.0, 1.0);
}
void main() {
  float id = floor(textureTile + .5);
  vec2 cell = vec2(mod(id, 8.0), floor(id / 8.0));
  vec2 coordinate = (cell * 16.0 + floor(fract(textureUv) * 16.0) + .5) / 128.0;
  vec3 base = pow(texture(atlas, coordinate).rgb, vec3(2.2));
  vec3 ambientLight = mix(vec3(.19, .24, .29), vec3(.055, .095, .17), night);
  // Ground and wall proximity give the block corners a soft contact shadow.
  float wallContact = smoothstep(0.0, .65, worldPosition.z + 3.5);
  float floorContact = smoothstep(0.0, .55, worldPosition.y);
  float contact = .64 + .36 * max(wallContact, floorContact);
  vec3 light = ambientLight * ambientOcclusion * contact;
  light += max(dot(surfaceNormal, sunDirection), 0.0) * sunlight()
    * mix(vec3(4.8, 2.8, 1.05), vec3(.24, .40, .8), night);
  light += lamp(vec3(2.7, 3.0, -2.1), vec3(1.0, .48, .14), mix(1.5, 4.0, night));
  light += lamp(vec3(-.85, 1.55, -2.75), vec3(1.0, .44, .12), mix(.9, 2.6, night));
  light += lamp(vec3(1.35, 2.1, -2.1), vec3(.24, .65, .56), boot * 1.8);
  // Warm floor bounce preserves the texture in the unlit faces.
  light += vec3(.14, .075, .025) * (1.0 - night * .7) * max(-surfaceNormal.y, 0.0);
  vec3 result = base * light;
  if (emissive > 0.0) result += base * emissive * 3.0;
  if (emissive < -.5) {
    float sweep = smoothstep(.0, .15, boot - (1.0 - textureUv.y) * .6);
    vec3 screen = base * 1.7 + vec3(.035, .14, .10);
    float line = step(.84, fract(textureUv.y * 100.0)) * .025;
    result = mix(vec3(.004, .008, .008), screen + line, sweep);
    vec3 view = normalize(eye - worldPosition);
    result += vec3(.035, .055, .065) * pow(1.0 - abs(dot(view, surfaceNormal)), 3.0);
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
float visibleSun(vec3 point) {
  vec4 projected = lightProjection * vec4(point, 1.0);
  vec3 coordinate = projected.xyz / projected.w * .5 + .5;
  return step(coordinate.z - .0005, texture(shadowMap, coordinate.xy).r);
}
void main() {
  vec3 original = texture(sceneColor, uv).rgb;
  vec3 bloom = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float angle = float(i) * 2.399963;
    vec2 offset = vec2(cos(angle), sin(angle)) * (3.0 + float(i) * 2.1) / resolution;
    vec3 sampleColor = texture(sceneColor, uv + offset).rgb;
    bloom += sampleColor * smoothstep(.73, .99, max(sampleColor.r, max(sampleColor.g, sampleColor.b)));
  }
  vec2 plane = (uv * 2.0 - 1.0) * .41421356;
  plane.x *= resolution.x / resolution.y;
  vec3 direction = normalize(cameraForward + cameraRight * plane.x + cameraUp * plane.y);
  float depth = texture(sceneDepth, uv).r * 2.0 - 1.0;
  // Only background rays through the open window see the distant sky.
  if (depth >= 1.0 && direction.x < -.001) {
    vec3 windowPoint = eye + direction * ((-4.0 - eye.x) / direction.x);
    if (abs(windowPoint.z) < 1.5 && windowPoint.y > 1.5 && windowPoint.y < 3.5) {
      vec2 pixel = floor(vec2(1.5 - windowPoint.z, windowPoint.y - 1.5) * 16.0);
      float altitude = pixel.y / 32.0;
      vec3 sunsetSky = mix(vec3(.98, .70, .42), vec3(.43, .55, .65), altitude);
      vec3 nightSky = mix(vec3(.21, .31, .40), vec3(.055, .095, .19), altitude);
      original = mix(sunsetSky, nightSky, night);
      float ridge = floor(6.0 + 3.0 * sin(pixel.x * .19) + 2.0 * cos(pixel.x * .40));
      if (pixel.y <= ridge) original = mix(vec3(.37, .42, .40), vec3(.08, .14, .18), night);
      if (max(abs(pixel.x - 30.0), abs(pixel.y - 20.0)) < 2.0)
        original = mix(vec3(1.0, .89, .65), vec3(.72, .81, .88), night);
    }
  }
  float cameraDepth = 2.0 * .08 * 70.0 / (70.08 - depth * 69.92);
  float distanceToSurface = min(cameraDepth / max(dot(direction, cameraForward), .01), 28.0);
  // Shadow-tested scattering places the light shafts inside the window opening.
  float scatter = 0.0;
  float stepSize = distanceToSurface / 24.0;
  float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  for (int i = 0; i < 24; i++) {
    vec3 point = eye + direction * ((float(i) + jitter) * stepSize);
    bool inside = point.x > -3.92 && point.x < 4.0 && point.y > .1 && point.y < 4.0 && point.z > -3.42 && point.z < 3.5;
    if (inside) scatter += visibleSun(point) * stepSize * .042;
  }
  vec3 lightHue = mix(vec3(1.0, .61, .26), vec3(.23, .40, .76), night);
  vec3 result = original + bloom / 12.0 * .17 + lightHue * scatter * mix(1.0, .25, night);
  float vignette = 1.0 - smoothstep(.12, .85, distance(uv, vec2(.5)));
  result *= .86 + .14 * vignette;
  color = vec4(result, 1.0);
}`

/** A self-contained, on-demand WebGL scene. Resources belong to this room instance. */
export function createPersonalRoom(canvas: HTMLCanvasElement, options: RoomOptions): RoomRenderer {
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
    cancelAnimationFrame(frame)
    resources.reverse().forEach(release => release())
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
  function uploadMesh(vertices: Float32Array) {
    const vao = gl.createVertexArray()
    const buffer = gl.createBuffer()
    if (!vao || !buffer) throw new Error('Unable to allocate room geometry')
    resources.push(() => { gl.deleteVertexArray(vao); gl.deleteBuffer(buffer) })
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
    const attributes = [[3, 0], [3, 3], [2, 6], [1, 8], [1, 9], [1, 10]]
    attributes.forEach(([size, offset], location) => {
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 44, offset * 4)
    })
    return { vao, count: vertices.length / 11 }
  }
  function matrix(program: WebGLProgram, name: string, value: Float32Array) {
    gl.uniformMatrix4fv(gl.getUniformLocation(program, name), false, value)
  }
  function vector(program: WebGLProgram, name: string, value: Vector3) {
    gl.uniform3fv(gl.getUniformLocation(program, name), value)
  }
  function scalar(program: WebGLProgram, name: string, value: number) {
    gl.uniform1f(gl.getUniformLocation(program, name), value)
  }
  function bindTexture(program: WebGLProgram, name: string, value: WebGLTexture, unit: number) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, value)
    gl.uniform1i(gl.getUniformLocation(program, name), unit)
  }

  try {
    const sceneProgram = shaderProgram(vertexSource, fragmentSource)
    const shadowProgram = shaderProgram(depthVertexSource, depthFragmentSource)
    const postProgram = shaderProgram(postVertexSource, postFragmentSource)
    const { vertices, visibleVertexCount, atlas: materialAtlas } = createRoomGeometry()
    const mesh = uploadMesh(vertices)
    const atlas = texture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, materialAtlas)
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
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count)

    const sceneTexture = texture()
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    const sceneDepth = texture()
    const sceneBuffer = framebuffer()
    let width = 0
    let height = 0
    let azimuth = .64
    let elevation = .53
    let radius = 15
    let lighting: RoomLighting = 'sunset'
    let laptopOpen = false
    let firstFrame = true
    let boot = 0
    let viewProjection = new Float32Array(16)
    let transition: { start: number; from: Camera; to: Camera; opening: boolean } | null = null
    let camera: Camera = orbitCamera()

    function orbitCamera(): Camera {
      const aspect = Math.max(.3, canvas.clientWidth / Math.max(1, canvas.clientHeight))
      const distance = radius * Math.max(1, 1.04 / aspect)
      const target: Vector3 = [0, 1.3, -.1]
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
      if (!disposed && !frame && !document.hidden) frame = requestAnimationFrame(draw)
    }
    function resize() {
      const pixelBudget = 1_250_000
      const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        canvas.clientWidth < 700 ? 1.25 : 1.5,
        Math.sqrt(pixelBudget / Math.max(1, canvas.clientWidth * canvas.clientHeight)),
      )
      const nextWidth = Math.max(1, Math.round(canvas.clientWidth * pixelRatio))
      const nextHeight = Math.max(1, Math.round(canvas.clientHeight * pixelRatio))
      if (width === nextWidth && height === nextHeight) return
      width = canvas.width = nextWidth
      height = canvas.height = nextHeight
      gl.bindTexture(gl.TEXTURE_2D, sceneTexture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.bindTexture(gl.TEXTURE_2D, sceneDepth)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, width, height, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneBuffer)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTexture, 0)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sceneDepth, 0)
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Unable to render room lighting')
      if (transition) transition.to = laptopOpen ? deskCamera() : orbitCamera()
      else camera = laptopOpen ? deskCamera() : orbitCamera()
    }
    function draw(now: number) {
      frame = 0
      if (disposed || document.hidden) return
      try {
        resize()
        let completed = false
        if (transition) {
          const elapsed = now - transition.start
          const progress = motion.matches ? 1 : clamp(elapsed / 1650, 0, 1)
          const eased = progress * progress * (3 - 2 * progress)
          camera = { eye: mix(transition.from.eye, transition.to.eye, eased), target: mix(transition.from.target, transition.to.target, eased) }
          boot = transition.opening ? clamp((elapsed - 1350) / 650, 0, 1) : 0
          if (motion.matches) boot = transition.opening ? 1 : 0
          if (progress === 1 && (!transition.opening || boot === 1)) {
            completed = transition.opening
            transition = null
          }
        }
        const night = lighting === 'night' ? 1 : 0
        viewProjection = multiply(perspective(width / height), lookAt(camera.eye, camera.target))
        gl.bindFramebuffer(gl.FRAMEBUFFER, sceneBuffer)
        gl.viewport(0, 0, width, height)
        gl.enable(gl.DEPTH_TEST)
        gl.clearColor(night ? .025 : .055, night ? .04 : .068, night ? .07 : .075, 1)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.useProgram(sceneProgram)
        matrix(sceneProgram, 'viewProjection', viewProjection)
        matrix(sceneProgram, 'lightProjection', lightProjection)
        vector(sceneProgram, 'sunDirection', normalize(subtract(SUN, [0, 1, 0])))
        vector(sceneProgram, 'eye', camera.eye)
        scalar(sceneProgram, 'night', night)
        scalar(sceneProgram, 'boot', boot)
        bindTexture(sceneProgram, 'atlas', atlas, 0)
        bindTexture(sceneProgram, 'shadowMap', shadowTexture, 1)
        gl.bindVertexArray(mesh.vao)
        gl.drawArrays(gl.TRIANGLES, 0, visibleVertexCount)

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
        gl.uniform2f(gl.getUniformLocation(postProgram, 'resolution'), width, height)
        scalar(postProgram, 'night', night)
        gl.bindVertexArray(null)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        if (!laptopOpen) {
          const projected = project(LAPTOP, viewProjection)
          options.onLaptopPosition?.((projected[0] * .5 + .5) * canvas.clientWidth, (.5 - projected[1] * .5) * canvas.clientHeight)
        } else if (!transition) positionLibrary()
        if (firstFrame) {
          firstFrame = false
          options.onReady()
        }
        if (completed) options.onLaptop()
        if (transition) requestDraw()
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
    function pointerUp(event: PointerEvent) {
      const pointer = pointers.get(event.pointerId)
      if (!pointer) return
      pointers.delete(event.pointerId)
      const wasClick = !pinching && !pointer.dragged && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) < 7
      if (pointers.size === 0) pinching = false
      if (wasClick && event.type === 'pointerup' && hitsLaptop(event)) approachLaptop()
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
        cancelAnimationFrame(frame)
        frame = 0
      } else requestDraw()
    }
    const observer = new ResizeObserver(requestDraw)
    observer.observe(canvas)
    canvas.addEventListener('pointerdown', pointerDown)
    canvas.addEventListener('pointermove', pointerMove)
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
      canvas.removeEventListener('pointerup', pointerUp)
      canvas.removeEventListener('pointercancel', pointerUp)
      canvas.removeEventListener('lostpointercapture', pointerUp)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('webglcontextlost', contextLost)
      document.removeEventListener('visibilitychange', visibilityChanged)
    })
    requestDraw()
    return {
      approachLaptop,
      leaveLaptop,
      setLighting(mode) { lighting = mode; requestDraw() },
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}
