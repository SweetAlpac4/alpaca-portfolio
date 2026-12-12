type Vec3 = [number, number, number]

/** One local-space model shared by the room and the close-up viewer. */
export function createLavenderGeometry() {
  const vertices: number[] = []
  const ceramic: Vec3 = [.77, .73, .63]
  const stem: Vec3 = [.34, .43, .27]
  const leaf: Vec3 = [.43, .54, .37]
  const flowers: Vec3[] = [[.48, .35, .66], [.61, .46, .77], [.68, .54, .81], [.55, .40, .70]]
  const normalize = (v: Vec3): Vec3 => {
    const length = Math.hypot(...v) || 1
    return v.map(n => n / length) as Vec3
  }
  const cross = (a: Vec3, b: Vec3): Vec3 => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
  function triangle(a: Vec3, b: Vec3, c: Vec3, color: Vec3) {
    const normal = normalize(cross(b.map((n, i) => n-a[i]) as Vec3, c.map((n, i) => n-a[i]) as Vec3))
    for (const p of [a, b, c]) vertices.push(...p, ...normal, ...color)
  }
  function ring(y: number, radius: number, top: number, topRadius: number, color: Vec3) {
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2
      const p: Vec3[] = [[Math.cos(a)*radius,y,Math.sin(a)*radius], [Math.cos(a)*topRadius,top,Math.sin(a)*topRadius], [Math.cos(b)*topRadius,top,Math.sin(b)*topRadius], [Math.cos(b)*radius,y,Math.sin(b)*radius]]
      triangle(p[0], p[1], p[2], color)
      triangle(p[0], p[2], p[3], color)
    }
  }
  function disc(y: number, radius: number, color: Vec3) {
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2
      triangle([0,y,0], [Math.cos(b)*radius,y,Math.sin(b)*radius], [Math.cos(a)*radius,y,Math.sin(a)*radius], color)
    }
  }
  // A faceted ceramic pot, an actual open rim, soil and a shallow saucer.
  ring(.012,.29,.05,.32,ceramic)
  disc(.05,.32,ceramic)
  ring(.05,.22,.43,.29,ceramic)
  ring(.39,.295,.45,.295,[.85,.81,.71])
  ring(.45,.295,.45,.25,[.89,.85,.76])
  ring(.45,.25,.40,.25,[.55,.51,.42])
  disc(.405,.25,[.23,.19,.15])
  ring(.12,.233,.15,.239,[.69,.65,.56])

  function branch(a: Vec3, b: Vec3, radius: number) {
    const axis = normalize(b.map((v,i) => v-a[i]) as Vec3)
    const u = normalize(cross(axis, [0,0,1])), v = cross(axis,u)
    const point = (p: Vec3, angle: number): Vec3 => p.map((n,i) => n + radius*(Math.cos(angle)*u[i]+Math.sin(angle)*v[i])) as Vec3
    for (let i = 0; i < 5; i++) {
      const p = i/5*Math.PI*2, q = (i+1)/5*Math.PI*2
      triangle(point(a,p),point(b,p),point(b,q),stem)
      triangle(point(a,p),point(b,q),point(a,q),stem)
    }
  }
  function bud(center: Vec3, size: Vec3, color: Vec3) {
    const point = (i: number, j: number): Vec3 => {
      const a=i/5*Math.PI, b=j/6*Math.PI*2
      return [center[0]+Math.sin(a)*Math.cos(b)*size[0], center[1]+Math.cos(a)*size[1], center[2]+Math.sin(a)*Math.sin(b)*size[2]]
    }
    for (let i=0;i<5;i++) for (let j=0;j<6;j++) {
      triangle(point(i,j),point(i+1,j),point(i+1,j+1),color)
      triangle(point(i,j),point(i+1,j+1),point(i,j+1),color)
    }
  }
  for (let i=0;i<13;i++) {
    const angle=i*2.399963
    const spread=i===0 ? .035 : .19+(i%3)*.055
    const height=1.24+(i%5)*.115
    const base: Vec3=[Math.cos(angle)*.075,.405,Math.sin(angle)*.075]
    const tip: Vec3=[Math.cos(angle)*spread,height,Math.sin(angle)*spread]
    branch(base,tip,.010)
    for (let j=0;j<3;j++) {
      const t=.20+j*.16
      const p=base.map((n,k)=>n+(tip[k]-n)*t) as Vec3
      for (const sign of [-1,1]) {
        const a=angle+j*.8, length=.16+(j%2)*.035
        const end: Vec3=[p[0]+Math.cos(a)*length*sign,p[1]+.075,p[2]+Math.sin(a)*length*sign]
        const middle: Vec3=[(p[0]+end[0])/2,(p[1]+end[1])/2+.014,(p[2]+end[2])/2]
        const left: Vec3=[middle[0]-Math.sin(a)*.025,middle[1],middle[2]+Math.cos(a)*.025]
        const right: Vec3=[middle[0]+Math.sin(a)*.025,middle[1]-.012,middle[2]-Math.cos(a)*.025]
        triangle(p,left,end,leaf)
        triangle(p,end,right,[.36,.47,.31])
      }
    }
    // Small overlapping whorls make long lavender spikes, with tapered tips.
    for (let tier=0;tier<5;tier++) {
      const t=1-tier*.048
      const p=base.map((n,k)=>n+(tip[k]-n)*t) as Vec3
      const radius=.022+Math.sin(tier/5*Math.PI)*.018
      for (let petal=0;petal<3;petal++) {
        const a=petal/3*Math.PI*2+tier*.75+angle
        bud([p[0]+Math.cos(a)*radius,p[1],p[2]+Math.sin(a)*radius],[.031,.047,.028],flowers[(i+tier+petal)%flowers.length])
      }
    }
    bud([tip[0],tip[1]+.045,tip[2]],[.025,.040,.024],flowers[2])
  }
  return new Float32Array(vertices)
}
