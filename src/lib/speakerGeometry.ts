import type { RoomObjectGeometry } from './roomObjectRenderer'
type V = [number, number, number]

/** Voxel jukebox enclosing the original desk ornament. */
export function createSpeakerGeometry(): RoomObjectGeometry {
  const mesh: number[] = []
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:V) {
    const p:V[] = [[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]]
    for(const f of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]]) {
      const a=p[f[0]],b=p[f[1]],c=p[f[2]],u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i])
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)
      for(const i of [0,1,2,0,2,3]) mesh.push(...p[f[i]],...n.map(v=>v/l),...color)
    }
  }
  // A small oak jukebox: square frame, checker grille, inset lid and disc slot.
  const wood: V = [.48,.29,.16], dark: V = [.24,.13,.075], trim: V = [.64,.43,.25]
  box(-.28,0,-.28,.56,.54,.56,wood)
  for(const y of [0,.48]) box(-.29,y,-.29,.58,.06,.58,dark)
  for(const x of [-.28,.23]) for(const z of [-.28,.23]) box(x,.06,z,.05,.42,.05,trim)
  for(let row=0;row<6;row++) for(let col=0;col<6;col++) {
    const color: V = (row+col)%2 ? [.22,.13,.09] : [.38,.23,.14]
    box(-.225+col*.075,.065+row*.068,.281,.07,.062,.005,color)
    box(-.286,.065+row*.068,-.225+col*.075,.005,.062,.07,color)
  }
  box(-.23,.54,-.23,.46,.025,.46,trim)
  box(-.19,.566,-.19,.38,.006,.38,wood)
  box(-.16,.573,-.035,.32,.004,.07,dark)
  box(-.12,.577,-.018,.24,.003,.036,[.055,.055,.05])
  return new Float32Array(mesh)
}
