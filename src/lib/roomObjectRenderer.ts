type Vec3 = readonly [number, number, number]
export type RoomObjectGeometry = Float32Array | {
  opaque: Float32Array
  glass: Float32Array
  label?: { vertices: Float32Array; uvs: Float32Array; texture: HTMLCanvasElement; ready?: Promise<void> }
}

/** Small colored-mesh renderer; resources belong to the caller's WebGL context. */
export function createRoomObjectRenderer(gl: WebGL2RenderingContext, geometry: RoomObjectGeometry, onUpdate?: () => void) {
  const opaque = geometry instanceof Float32Array ? geometry : geometry.opaque
  const glass = geometry instanceof Float32Array ? new Float32Array(0) : geometry.glass
  const label = geometry instanceof Float32Array ? undefined : geometry.label
  const labelVertices = label?.vertices ?? new Float32Array(0)
  const opaqueCount = opaque.length / 9
  const labelCount = labelVertices.length / 9
  const glassCount = glass.length / 9
  const glassStart = opaqueCount + labelCount
  const resources: (() => void)[] = []
  let disposed = false
  const dispose = () => { disposed = true; resources.splice(0).reverse().forEach(release => release()) }
  try {
    const program = gl.createProgram()
    if (!program) throw new Error('Unable to allocate object shader')
    resources.push(() => gl.deleteProgram(program))
    const sources = [
      `#version 300 es
      precision highp float;
      layout(location=0) in vec3 position;
      layout(location=1) in vec3 normal;
      layout(location=2) in vec3 pigment;
      layout(location=3) in vec2 uv;
      uniform mat4 viewProjection;
      uniform vec3 origin;
      uniform float scale;
      uniform float angle;
      out vec3 surfaceNormal;
      out vec3 surfaceColor;
      out float localHeight;
      out vec3 worldPosition;
      out vec2 textureUv;
      void main() {
        float c=cos(angle), s=sin(angle);
        mat3 rotation=mat3(c,0,-s, 0,1,0, s,0,c);
        surfaceNormal=rotation*normal;
        surfaceColor=pigment;
        localHeight=position.y;
        textureUv=uv;
        worldPosition=origin+rotation*position*scale;
        gl_Position=viewProjection*vec4(worldPosition,1.0);
      }`,
      `#version 300 es
      precision highp float;
      in vec3 surfaceNormal;
      in vec3 surfaceColor;
      in float localHeight;
      in vec3 worldPosition;
      in vec2 textureUv;
      uniform float night;
      uniform float glass;
      uniform vec3 eye;
      uniform sampler2D labelTexture;
      uniform float textured;
      out vec4 color;
      void main() {
        vec3 normal=normalize(surfaceNormal);
        if (!gl_FrontFacing) normal=-normal;
        if (glass > .5) {
          vec3 view=normalize(eye-worldPosition);
          float rim=pow(1.0-abs(dot(normal,view)),3.0);
          float shine=pow(max(dot(reflect(-normalize(vec3(-3,6,4)),normal),view),0.0),48.0);
          vec3 tint=mix(surfaceColor,vec3(.98,1.0,.96),rim*.65+shine*.35);
          color=vec4(tint,.045+rim*.29+shine*.23);
          return;
        }
        float key=max(dot(normal,normalize(vec3(-3,6,4))),0.0);
        float fill=max(dot(normal,normalize(vec3(4,2,-3))),0.0);
        vec3 light=mix(vec3(.66,.64,.60),vec3(.37,.43,.56),night);
        light+=key*mix(vec3(.42,.38,.32),vec3(.25,.28,.37),night)+fill*.13;
        float contact=mix(.79,1.0,smoothstep(.0,.50,localHeight));
        vec3 pigment=textured>.5 ? texture(labelTexture,textureUv).rgb : surfaceColor;
        color=vec4(pigment*light*contact,1.0);
      }`,
    ]
    for (const [i,type] of [gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].entries()) {
      const shader=gl.createShader(type)
      if (!shader) throw new Error('Unable to allocate object shader')
      gl.shaderSource(shader,sources[i])
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
        const message=gl.getShaderInfoLog(shader)
        gl.deleteShader(shader)
        throw new Error(message ?? 'Unable to compile object shader')
      }
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error('Unable to link object shader')
    const vao=gl.createVertexArray(), buffer=gl.createBuffer()
    if (vao) resources.push(()=>gl.deleteVertexArray(vao))
    if (buffer) resources.push(()=>gl.deleteBuffer(buffer))
    if (!vao || !buffer) throw new Error('Unable to allocate object mesh')
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    // Upload directly into the final ranges. Draw closures keep only counts.
    if (!labelCount && !glassCount) gl.bufferData(gl.ARRAY_BUFFER, opaque, gl.STATIC_DRAW)
    else {
      gl.bufferData(gl.ARRAY_BUFFER, (glassStart + glassCount) * 36, gl.STATIC_DRAW)
      if (opaqueCount) gl.bufferSubData(gl.ARRAY_BUFFER, 0, opaque)
      if (labelCount) gl.bufferSubData(gl.ARRAY_BUFFER, opaque.byteLength, labelVertices)
      if (glassCount) gl.bufferSubData(gl.ARRAY_BUFFER, glassStart * 36, glass)
    }
    for (let i=0;i<3;i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12)
    }
    let labelTexture: WebGLTexture | null = null
    if (label) {
      const uvBuffer=gl.createBuffer()
      labelTexture=gl.createTexture()
      if (uvBuffer) resources.push(()=>gl.deleteBuffer(uvBuffer))
      if (labelTexture) resources.push(()=>gl.deleteTexture(labelTexture))
      if (!uvBuffer || !labelTexture) throw new Error('Unable to allocate object label')
      const coordinates=new Float32Array((glassStart + glassCount)*2)
      coordinates.set(label.uvs,opaqueCount*2)
      gl.bindBuffer(gl.ARRAY_BUFFER,uvBuffer)
      gl.bufferData(gl.ARRAY_BUFFER,coordinates,gl.STATIC_DRAW)
      gl.enableVertexAttribArray(3)
      gl.vertexAttribPointer(3,2,gl.FLOAT,false,8,0)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D,labelTexture)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,label.texture)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      gl.generateMipmap(gl.TEXTURE_2D)
      void label.ready?.then(() => {
        if (disposed || gl.isContextLost()) return
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D,labelTexture)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,label.texture)
        gl.generateMipmap(gl.TEXTURE_2D)
        onUpdate?.()
      }).catch(() => { /* The readable green label remains available offline. */ })
    }
    const uniforms=Object.fromEntries(['viewProjection','origin','scale','angle','night','glass','eye','textured','labelTexture'].map(name=>[name,gl.getUniformLocation(program,name)]))
    return {
      draw(matrix: Float32Array, origin: Vec3, scale=1, angle=0, night=0, eye: Vec3=[0,2,6], includeGlass=true) {
        gl.useProgram(program)
        gl.uniformMatrix4fv(uniforms.viewProjection,false,matrix)
        gl.uniform3fv(uniforms.origin,origin)
        gl.uniform1f(uniforms.scale,scale)
        gl.uniform1f(uniforms.angle,angle)
        gl.uniform1f(uniforms.night,night)
        gl.uniform3fv(uniforms.eye,eye)
        gl.uniform1f(uniforms.glass,0)
        gl.uniform1f(uniforms.textured,0)
        gl.bindVertexArray(vao)
        if (opaqueCount) gl.drawArrays(gl.TRIANGLES,0,opaqueCount)
        if (labelTexture) {
          gl.activeTexture(gl.TEXTURE0)
          gl.bindTexture(gl.TEXTURE_2D,labelTexture)
          gl.uniform1i(uniforms.labelTexture,0)
          gl.uniform1f(uniforms.textured,1)
          gl.drawArrays(gl.TRIANGLES,opaqueCount,labelCount)
          gl.uniform1f(uniforms.textured,0)
        }
        if (glassCount && includeGlass) {
          gl.uniform1f(uniforms.glass,1)
          gl.enable(gl.BLEND)
          gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
          gl.depthMask(false)
          // Back faces first; the opaque contents still occlude glass behind them.
          gl.enable(gl.CULL_FACE)
          for (const face of [gl.FRONT,gl.BACK]) {
            gl.cullFace(face)
            gl.drawArrays(gl.TRIANGLES,glassStart,glassCount)
          }
          gl.disable(gl.CULL_FACE)
          gl.depthMask(true)
          gl.disable(gl.BLEND)
        }
      },
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}
