import type { RoomObjectGeometry } from './roomObjectRenderer'
import referenceUrl from '../assets/room/tea-reference.png'

type Vec3 = [number, number, number]

/** Stylized green-label Teh Pucuk Harum Less Sugar, shared by room and inspection. */
export function createTeaBottleGeometry(): RoomObjectGeometry {
  const opaque: number[] = [], glass: number[] = [], labelVertices: number[] = [], uvs: number[] = []
  const tea: Vec3 = [.80,.34,.045]
  const plastic: Vec3 = [.91,.91,.78]
  const cap: Vec3 = [.78,.60,.30]
  function ring(y: number, radius: number, top: number, upperRadius: number, color: Vec3, target=opaque, label=false) {
    for (let i=0;i<64;i++) {
      const a=i/64*Math.PI*2, b=(i+1)/64*Math.PI*2
      const p: Vec3[]=[[Math.cos(a)*radius,y,Math.sin(a)*radius],[Math.cos(a)*upperRadius,top,Math.sin(a)*upperRadius],[Math.cos(b)*upperRadius,top,Math.sin(b)*upperRadius],[Math.cos(b)*radius,y,Math.sin(b)*radius]]
      const slope=(radius-upperRadius)/(top-y || 1)
      const length=Math.hypot(1,slope)
      const coordinates=[[1-i/64,1],[1-i/64,0],[1-(i+1)/64,0],[1-(i+1)/64,1]]
      for (const j of [0,1,2,0,2,3]) {
        const angle=j<2?a:b
        target.push(...p[j],Math.cos(angle)/length,slope/length,Math.sin(angle)/length,...color)
        if (label) uvs.push(...coordinates[j])
      }
    }
  }
  function disc(y: number, radius: number, color: Vec3) {
    for (let i=0;i<64;i++) {
      const a=i/64*Math.PI*2, b=(i+1)/64*Math.PI*2
      for (const p of [[0,y,0],[Math.cos(b)*radius,y,Math.sin(b)*radius],[Math.cos(a)*radius,y,Math.sin(a)*radius]]) opaque.push(...p,0,1,0,...color)
    }
  }
  // Match the supplied slim bottle: long sleeve, pinched waist and round shoulders.
  const profile=[[.01,.235],[.045,.275],[.09,.286],[1.045,.286],[1.08,.289],[1.105,.278],[1.13,.263],[1.155,.259],[1.18,.277],[1.205,.293],[1.25,.301],[1.32,.300],[1.40,.286],[1.48,.267],[1.55,.237],[1.61,.201],[1.65,.170],[1.68,.143],[1.74,.137]]
  for (let i=0;i<profile.length-1;i++) {
    const [y,radius]=profile[i], [top,upperRadius]=profile[i+1]
    const tint: Vec3=y>1.2 ? [.87,.37+(y-1.2)*.12,.045] : tea
    ring(y,radius-.008,top,upperRadius-.008,tint)
  }
  disc(1.74,.128,[.72,.28,.025])
  for (let i=0;i<profile.length-1;i++) ring(profile[i][0],profile[i][1],profile[i+1][0],profile[i+1][1],plastic,glass)
  ring(1.71,.15,1.735,.15,[.64,.47,.21])
  ring(1.735,.16,1.765,.175,[.84,.67,.35])
  ring(1.765,.175,1.875,.175,cap)
  ring(1.875,.175,1.90,.158,[.91,.75,.45])
  disc(1.90,.158,[.87,.71,.40])
  for (let i=0;i<40;i++) {
    const angle=i/40*Math.PI*2, width=.012
    const a: Vec3=[Math.cos(angle)*.176,1.775,Math.sin(angle)*.176]
    const b: Vec3=[Math.cos(angle+width)*.176,1.775,Math.sin(angle+width)*.176]
    for (const p of [a,[a[0],1.865,a[2]],[b[0],1.865,b[2]],a,[b[0],1.865,b[2]],b]) opaque.push(...p,Math.cos(angle),0,Math.sin(angle),.64,.48,.23)
  }
  ring(.045,.290,1.045,.290,[1,1,1],labelVertices,true)

  const texture=document.createElement('canvas')
  texture.width=1024; texture.height=1024
  const ctx=texture.getContext('2d')
  if (!ctx) throw new Error('Unable to draw the tea label')
  ctx.fillStyle='#38964b'; ctx.fillRect(0,0,1024,1024)
  // Readable fallback while the owner's local reference image decodes.
  for (const x of [256,768]) {
    ctx.textAlign='center'; ctx.lineJoin='round'
    ctx.fillStyle='#fffde3'; ctx.strokeStyle='#244a2a';ctx.lineWidth=12
    ctx.font='bold 93px Arial, sans-serif';ctx.strokeText('pucuk',x,230);ctx.fillText('pucuk',x,230)
    ctx.font='bold 62px Arial, sans-serif';ctx.strokeText('HARUM',x,300);ctx.fillText('HARUM',x,300)
    ctx.fillStyle='#d1c465';ctx.fillRect(x-180,780,360,100)
    ctx.fillStyle='#366b2b';ctx.font='bold 34px Arial, sans-serif';ctx.fillText('LESS SUGAR',x,843)
  }
  const reference=new Image()
  reference.src=referenceUrl
  const ready=reference.decode().then(() => {
    // Sample the label on the right-hand bottle. Undo its photographed cylindrical
    // compression so the real logo reads correctly when wrapped around this model.
    for (const offset of [0,512]) for (let x=0;x<512;x++) {
      const a=x/512*Math.PI-Math.PI/2, b=(x+1)/512*Math.PI-Math.PI/2
      const sourceX=88+(Math.sin(a)+1)*35.5
      const sourceWidth=Math.max(.01,(Math.sin(b)-Math.sin(a))*35.5)
      ctx.drawImage(reference,sourceX,133,sourceWidth,141,offset+x,0,1,1024)
    }
  })
  return {opaque:new Float32Array(opaque),glass:new Float32Array(glass),label:{vertices:new Float32Array(labelVertices),uvs:new Float32Array(uvs),texture,ready}}
}
