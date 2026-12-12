import type { RoomObjectGeometry } from './roomObjectRenderer'
type V = [number, number, number]

/** A wooden display ship: plank-built hull, linen sails, rigging and brass supports. */
export function createShipGeometry(): RoomObjectGeometry {
  const mesh: number[] = []
  const wood: V = [.43, .25, .12], gold: V = [.68, .51, .26]
  function tri(a: V, b: V, c: V, color: V) {
    const u = b.map((v,i) => v-a[i]), v = c.map((v,i) => v-a[i])
    const n = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
    const length = Math.hypot(...n) || 1
    for (const p of [a,b,c]) mesh.push(...p,...n.map(v => v/length),...color)
  }
  function quad(a: V,b: V,c: V,d: V,color: V) { tri(a,b,c,color);tri(a,c,d,color) }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:V) {
    const p:V[] = [[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]]
    for(const f of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]]) quad(p[f[0]],p[f[1]],p[f[2]],p[f[3]],color)
  }
  function rod(a:V,b:V,r:number,color:V) {
    const axis=b.map((v,i)=>v-a[i]), len=Math.hypot(...axis)
    const dir=axis.map(v=>v/len)
    const seed=Math.abs(dir[1])>.9?[1,0,0]:[0,1,0]
    const cross=[dir[1]*seed[2]-dir[2]*seed[1],dir[2]*seed[0]-dir[0]*seed[2],dir[0]*seed[1]-dir[1]*seed[0]]
    const size=Math.hypot(...cross), u=cross.map(v=>v/size)
    const v=[dir[1]*u[2]-dir[2]*u[1],dir[2]*u[0]-dir[0]*u[2],dir[0]*u[1]-dir[1]*u[0]]
    const point=(p:V,t:number):V=>p.map((n,i)=>n+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t))) as V
    for(let i=0;i<8;i++) quad(point(a,i*Math.PI/4),point(a,(i+1)*Math.PI/4),point(b,(i+1)*Math.PI/4),point(b,i*Math.PI/4),color)
  }
  const rope: V = [.31,.27,.20], iron: V = [.16,.20,.21]
  const mix = (a:V,b:V,t:number):V => a.map((n,i)=>n+(b[i]-n)*t) as V
  function line(points:V[],radius:number,color:V) {
    for(let i=1;i<points.length;i++) rod(points[i-1],points[i],radius,color)
  }
  function ring(center:V,r:number,tube:number,color:V,plane:'xy'|'xz'='xy') {
    const points:V[]=[]
    for(let i=0;i<=24;i++) {
      const a=i/24*Math.PI*2
      points.push(plane==='xy'?[center[0]+r*Math.cos(a),center[1]+r*Math.sin(a),center[2]]:[center[0]+r*Math.cos(a),center[1],center[2]+r*Math.sin(a)])
    }
    line(points,tube,color)
  }
  // Stepped walnut plinth and turned brass cradles.
  box(-.91,0,-.35,1.82,.065,.70,[.21,.12,.075])
  box(-.87,.065,-.31,1.74,.025,.62,gold)
  box(-.84,.09,-.29,1.68,.045,.58,[.36,.21,.12])
  for(const x of [-.48,.48]) {
    rod([x,.13,0],[x,.35,0],.035,gold)
    for(const y of [.15,.27]) ring([x,y,0],.052,.012,gold,'xz')
    rod([x,.30,-.14],[x,.30,.14],.025,gold)
  }
  box(-.28,.015,.351,.56,.04,.012,gold)
  for(const x of [-.25,.25]) rod([x,.035,.363],[x,.035,.369],.009,iron)

  const sections=[[-1.04,.015],[-.87,.18],[-.65,.29],[-.35,.34],[0,.35],[.35,.33],[.68,.26],[.90,.15],[1.07,.015]]
  function hull(j:number,t:number,side:number):V {
    const [x,w]=sections[j]
    return [x*(.78+t*.22),.31+t*.35+Math.abs(x)**3*.10,side*w*(.32+t*.68)]
  }
  // Individually colored planks, offset butt joints, treenails and grain strokes.
  for(let row=0;row<7;row++) {
    const lo=row/7, hi=(row+1)/7-.008
    for(let i=0;i<sections.length-1;i++) for(const side of [-1,1]) {
      const shade=((i*7+row*3)%9)/9
      const color:V=[.38+shade*.18,.20+shade*.13,.095+shade*.075]
      const a=hull(i,lo,side),b=hull(i+1,lo,side),c=hull(i+1,hi,side),d=hull(i,hi,side)
      quad(a,b,c,d,color)
      const seam=(row%2?.35:.7)
      rod(mix(a,b,seam),mix(d,c,seam),.0035,[.25,.14,.075])
      for(const t of [.15,.85]) {
        const nail=mix(mix(a,d,.5),mix(b,c,.5),t)
        rod(nail,[nail[0],nail[1],nail[2]+side*.004],.005,gold)
      }
      const grainA=mix(mix(a,d,.62),mix(b,c,.62),.18)
      const grainB=mix(mix(a,d,.67),mix(b,c,.67),.77)
      grainA[2]+=side*.002;grainB[2]+=side*.002
      rod(grainA,grainB,.0018,[color[0]*.8,color[1]*.8,color[2]*.8])
    }
  }
  for(let i=0;i<sections.length-1;i++) {
    const [x,w]=sections[i], [xx,ww]=sections[i+1]
    const y=.66+Math.abs(x)**3*.10, yy=.66+Math.abs(xx)**3*.10
    quad([x,y,-w],[x,y,w],[xx,yy,ww],[xx,yy,-ww],[.65,.45,.25])
    for(let j=-3;j<=3;j++) rod([x,y+.002,w*j/4],[xx,yy+.002,ww*j/4],.003,[.37,.25,.14])
    for(const side of [-1,1]) {
      // Dark wale and gold sheer line define the hull from across the room.
      rod(hull(i,.73,side),hull(i+1,.73,side),.019,[.20,.25,.24])
      rod(hull(i,.88,side),hull(i+1,.88,side),.009,gold)
      rod([x,y+.04,w*side],[xx,yy+.04,ww*side],.019,wood)
      rod([x,y+.15,w*side],[xx,yy+.15,ww*side],.012,gold)
      for(const t of [0,.5]) {
        const p=mix([x,y,w*side],[xx,yy,ww*side],t)
        rod([p[0],p[1]+.03,p[2]],[p[0],p[1]+.15,p[2]],.009,wood)
      }
    }
  }
  // Raised aft cabin, tiny windows and a slatted companionway.
  box(-.83,.72,-.18,.36,.20,.36,[.37,.24,.14])
  box(-.86,.92,-.21,.42,.035,.42,[.22,.29,.27])
  for(const side of [-1,1]) for(const x of [-.75,-.59]) {
    box(x-.045,.79,side>.0?.181:-.19,.09,.09,.009,gold)
    box(x-.032,.803,side>.0?.191:-.20,.064,.064,.009,[.12,.20,.22])
    rod([x,.805,side*.202],[x,.865,side*.202],.004,gold)
  }
  for(let i=0;i<4;i++) box(-.46+i*.04,.70+(3-i)*.035,-.09,.045,.035,.18,wood)
  box(-.16,.675,-.15,.27,.025,.30,[.24,.17,.11])
  for(let i=0;i<6;i++) {
    box(-.15+i*.047,.702,-.14,.012,.012,.28,gold)
    box(-.15,.703,-.14+i*.05,.25,.009,.009,wood)
  }
  // Coiled deck ropes and two small barrels.
  for(const x of [.61,-.25]) for(let i=0;i<4;i++) ring([x,.71+i*.006,.17],.035+i*.01,.005,[.60,.48,.30],'xz')
  for(const z of [-.17,.17]) {
    rod([.46,.69,z],[.46,.83,z],.063,wood)
    for(const y of [.715,.80]) ring([.46,y,z],.064,.008,iron,'xz')
    ring([.46,.83,z],.058,.008,gold,'xz')
  }
  // A hanging iron anchor on the near bow.
  const anchorZ=.29
  ring([.72,.70,anchorZ],.027,.008,iron)
  rod([.72,.68,anchorZ],[.72,.48,anchorZ],.012,iron)
  rod([.65,.64,anchorZ],[.79,.64,anchorZ],.013,wood)
  line([[.61,.55,anchorZ],[.65,.48,anchorZ],[.72,.46,anchorZ],[.79,.48,anchorZ],[.83,.55,anchorZ]],.014,iron)
  for(const side of [-1,1]) tri([.72+side*.11,.55,anchorZ],[.72+side*.06,.53,anchorZ],[.72+side*.09,.49,anchorZ],iron)
  line([[.72,.72,anchorZ],[.77,.83,.23],[.84,.79,.12]],.007,rope)

  rod([.78,.73,0],[1.30,.96,0],.026,wood)
  // Curved linen panels, stitched seams and reinforced hems.
  for(const [x,height,width] of [[-.40,1.71,.60],[.30,1.96,.72]]) {
    rod([x,.65,0],[x,height,0],.028,wood)
    for(const y of [.78,1.12,height-.12]) ring([x,y,0],.031,.007,gold,'xz')
    for(const [top,bottom,span] of [[height-.13,height-.57,width],[height-.65,.87,width*.87]]) {
      rod([x-span/2-.04,top,0],[x+span/2+.04,top,0],.019,wood)
      const point=(u:number,v:number,offset=0):V=>[
        x+(u-.5)*span*(1-.12*v),
        top+(bottom-top)*v+.045*Math.sin(u*Math.PI)*v,
        .025+.17*Math.sin(u*Math.PI)*Math.sin(v*Math.PI*.85)+offset,
      ]
      for(let i=0;i<12;i++) for(let j=0;j<8;j++) {
        const color:V=i%4===0?[.83,.78,.64]:[.94-j*.007,.90-j*.009,.77-j*.008]
        const a=point(i/12,j/8),b=point((i+1)/12,j/8),c=point((i+1)/12,(j+1)/8),d=point(i/12,(j+1)/8)
        quad(a,b,c,d,color);quad(d,c,b,a,color)
      }
      for(const u of [0,.25,.5,.75,1]) line(Array.from({length:13},(_,j)=>point(u,j/12,.003)),.003,[.66,.57,.40])
      for(const v of [0,1]) line(Array.from({length:17},(_,j)=>point(j/16,v,.003)),.007,[.69,.59,.41])
      for(let i=1;i<12;i++) {
        const p=point(i/12,.95,.005)
        rod(p,[p[0]+.009,p[1]-.008,p[2]],.002,wood)
      }
      for(const u of [0,1]) rod(point(u,1),[x+(u-.5)*.42,.75,(u-.5)*.42],.005,rope)
    }
    // Ratlines on both sides: a visible ladder of ropes, not just four straight stays.
    for(const side of [-1,1]) {
      const top:V=[x,height-.10,0]
      const left:V=[x-.23,.73,side*.28], right:V=[x+.23,.73,side*.28]
      for(let i=0;i<4;i++) rod(top,mix(left,right,i/3),.005,rope)
      for(let i=2;i<=10;i++) rod(mix(top,left,i/11),mix(top,right,i/11),.004,rope)
    }
    // Forked, slightly folded pennant.
    const a:V=[x,height,0],b:V=[x+.16,height-.025,.025],c:V=[x+.30,height-.01,.01],d:V=[x+.23,height-.08,0],e:V=[x+.29,height-.14,.01],f:V=[x,height-.13,0]
    for(const [p,q,r] of [[a,b,f],[b,d,f],[b,c,d],[d,e,f]]) {tri(p,q,r,[.48,.18,.12]);tri(r,q,p,[.48,.18,.12])}
  }
  rod([-.95,.78,0],[.30,1.94,0],.006,rope)
  rod([.30,1.94,0],[1.30,.96,0],.006,rope)
  // A triangular forward staysail completes the silhouette.
  const jib:V[]=[[.40,1.78,.015],[1.21,.98,.015],[.67,1.01,.10]]
  tri(jib[0],jib[1],jib[2],[.88,.83,.69]);tri(jib[2],jib[1],jib[0],[.88,.83,.69])
  line([...jib,jib[0]],.006,[.63,.53,.37])
  for(const t of [.25,.5,.75]) rod(mix(jib[0],jib[2],t),mix(jib[1],jib[2],t),.003,[.72,.64,.48])
  return { opaque:new Float32Array(mesh),glass:new Float32Array() }
}
