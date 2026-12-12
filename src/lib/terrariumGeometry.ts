import type { RoomObjectGeometry } from './roomObjectRenderer'

type Vec3 = [number, number, number]

/** A miniature green landscape inside a clear, cork-topped glass jar. */
export function createTerrariumGeometry(): RoomObjectGeometry {
  const opaque: number[] = [], glass: number[] = []
  const moss: Vec3 = [.32, .49, .18]
  const bark: Vec3 = [.34, .25, .15]
  const normalize = (p: Vec3): Vec3 => {
    const length = Math.hypot(...p) || 1
    return p.map(value => value / length) as Vec3
  }
  function triangle(a: Vec3, b: Vec3, c: Vec3, color: Vec3, target = opaque) {
    const u = b.map((value, i) => value - a[i]), v = c.map((value, i) => value - a[i])
    const normal = normalize([u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]])
    for (const p of [a, b, c]) target.push(...p, ...normal, ...color)
  }
  function ring(y: number, radius: number, top: number, upperRadius: number, color: Vec3, target = opaque) {
    for (let i = 0; i < 32; i++) {
      const a = i / 32 * Math.PI * 2, b = (i + 1) / 32 * Math.PI * 2
      const p: Vec3[] = [[Math.cos(a)*radius,y,Math.sin(a)*radius], [Math.cos(a)*upperRadius,top,Math.sin(a)*upperRadius], [Math.cos(b)*upperRadius,top,Math.sin(b)*upperRadius], [Math.cos(b)*radius,y,Math.sin(b)*radius]]
      triangle(p[0], p[1], p[2], color, target)
      triangle(p[0], p[2], p[3], color, target)
    }
  }
  function disc(y: number, radius: number, color: Vec3) {
    for (let i = 0; i < 32; i++) {
      const a = i / 32 * Math.PI * 2, b = (i + 1) / 32 * Math.PI * 2
      triangle([0,y,0], [Math.cos(b)*radius,y,Math.sin(b)*radius], [Math.cos(a)*radius,y,Math.sin(a)*radius], color)
    }
  }
  function stone(center: Vec3, size: Vec3, color: Vec3, sides = 7, rows = 5) {
    const point = (i: number, j: number): Vec3 => {
      const a = i / rows * Math.PI, b = j / sides * Math.PI * 2
      return [center[0]+Math.sin(a)*Math.cos(b)*size[0], center[1]+Math.cos(a)*size[1], center[2]+Math.sin(a)*Math.sin(b)*size[2]]
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) {
      triangle(point(i,j), point(i+1,j+1), point(i+1,j), color)
      triangle(point(i,j), point(i,j+1), point(i+1,j+1), color)
    }
  }
  function branch(a: Vec3, b: Vec3, radius: number, color = bark) {
    // Upright plant stems are slender enough for an inexpensive crossed prism.
    const offsets: Vec3[] = [[radius,0,0],[0,0,radius],[-radius,0,0],[0,0,-radius]]
    const add = (p: Vec3, q: Vec3): Vec3 => p.map((value,i) => value+q[i]) as Vec3
    for (let i = 0; i < 4; i++) {
      const j = (i+1)%4
      triangle(add(a,offsets[i]), add(b,offsets[i]), add(b,offsets[j]), color)
      triangle(add(a,offsets[i]), add(b,offsets[j]), add(a,offsets[j]), color)
    }
  }
  // Drainage stones, charcoal, soil and a gently uneven carpet of moss.
  ring(.035,.48,.12,.58,[.43,.41,.33])
  disc(.12,.58,[.48,.46,.37])
  ring(.12,.58,.17,.61,[.19,.20,.15])
  ring(.17,.61,.32,.635,[.29,.22,.14])
  ring(.32,.635,.37,.635,[.38,.29,.18])
  ring(.37,.635,.40,.62,moss)
  disc(.40,.62,moss)
  for (let i = 0; i < 38; i++) {
    const angle = i*2.399963, radius = .54*Math.sqrt((i+.5)/38)
    const x = Math.cos(angle)*radius, z = Math.sin(angle)*radius
    stone([x,.405,z],[.09+(i%3)*.02,.035+(i%4)*.012,.10],[.29+(i%4)*.025,.44+(i%3)*.035,.15+(i%2)*.02])
  }
  for (let i = 0; i < 30; i++) {
    const angle = i/30*Math.PI*2
    stone([Math.cos(angle)*.53,.095,Math.sin(angle)*.53],[.053,.037,.046],[.49+(i%3)*.05,.47+(i%3)*.045,.37+(i%3)*.04],6,3)
  }
  // A tiny branching tree, with asymmetrical clusters rather than one solid ball.
  const root: Vec3 = [-.15,.43,-.17], fork: Vec3 = [-.12,.94,-.17]
  branch(root,fork,.035)
  for (const [x,y,z,r] of [[-.31,1.13,-.18,.19],[.02,1.26,-.19,.22],[-.09,1.36,-.13,.19],[.18,1.11,-.12,.18],[-.10,1.11,.04,.20]]) {
    branch([-.13,.79,-.17],[x,y-.05,z],.017)
    stone([x,y,z],[r,r*.75,r*.87],[.29+(y-1)*.35,.51+(y-1)*.30,.16],9,6)
    stone([x-.035,y+.05,z+.04],[r*.72,r*.55,r*.64],[.42,.62,.22],8,5)
  }
  stone([.30,.52,.12],[.17,.16,.12],[.49,.53,.43])
  stone([.40,.45,.23],[.09,.07,.07],[.58,.60,.49])
  // Long paired leaflets give the foreground ferns a recognisable silhouette.
  for (const [x,z,size] of [[-.34,.25,1],[.30,-.32,.75],[.08,.38,.7]]) {
    for (let frond = 0; frond < 6; frond++) {
      const angle = frond/6*Math.PI*2+.3
      const origin: Vec3 = [x,.44,z]
      const tip: Vec3 = [x+Math.cos(angle)*.23*size,.44+.33*size,z+Math.sin(angle)*.23*size]
      branch(origin,tip,.007,[.38,.54,.20])
      for (let j = 1; j < 6; j++) {
        const t = j/6, length = .09*Math.sin(t*Math.PI)*size
        const p = origin.map((value,k) => value+(tip[k]-value)*t) as Vec3
        for (const sign of [-1,1]) {
          const end: Vec3 = [p[0]-Math.sin(angle)*length*sign,p[1]+.035,p[2]+Math.cos(angle)*length*sign]
          const side: Vec3 = [(p[0]+end[0])/2+Math.cos(angle)*.022,(p[1]+end[1])/2-.02,(p[2]+end[2])/2+Math.sin(angle)*.022]
          triangle(p,end,side,[.46,.65,.25])
        }
      }
    }
  }
  // The glass is a separate transparent shell, drawn after the living contents.
  const profile = [[.02,.48],[.07,.58],[.20,.67],[1.13,.67],[1.32,.59],[1.44,.43],[1.49,.38],[1.60,.38]]
  for (let i = 0; i < profile.length-1; i++) ring(profile[i][0],profile[i][1],profile[i+1][0],profile[i+1][1],[.73,.88,.85],glass)
  ring(1.56,.39,1.62,.39,[.82,.94,.90],glass)
  ring(1.62,.39,1.62,.35,[.82,.94,.90],glass)
  ring(1.62,.35,1.56,.35,[.73,.88,.85],glass)
  // A cork lid, including a subtly mottled cut surface.
  ring(1.59,.355,1.70,.40,[.57,.39,.22])
  ring(1.70,.40,1.73,.38,[.70,.51,.30])
  disc(1.73,.38,[.73,.56,.35])
  for (let i = 0; i < 22; i++) {
    const angle = i*2.399963, radius = .33*Math.sqrt((i+.5)/22)
    stone([Math.cos(angle)*radius,1.731,Math.sin(angle)*radius],[.014,.001,.009],[.53,.38,.22],5,2)
  }
  return { opaque: new Float32Array(opaque), glass: new Float32Array(glass) }
}
