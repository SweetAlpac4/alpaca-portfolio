import type { CSSProperties } from 'react'

type Material = 'stone' | 'wool' | 'cream' | 'pink' | 'eye' | 'hoof' | 'grass' | 'stem'
function Block({ x, y, z, w = 32, d = 32, h = 24, material = 'stone' }: {
  x: number; y: number; z: number; w?: number; d?: number; h?: number; material?: Material
}) {
  return <span className={`room-block room-block--${material}`} style={{
    '--x': `${x}px`, '--y': `${y}px`, '--z': `${z}px`, '--w': `${w}px`, '--d': `${d}px`, '--h': `${h}px`,
  } as CSSProperties}><i /><i /><i /><i /><i /><i /></span>
}

const terrain = [[54, 54], [8, 30]]
function Flower({x,y,z}: {x:number; y:number; z:number}) {
  return <span>
    <Block x={x} y={y} z={z} w={2} d={2} h={6} material="stem" />
    <Block x={x-3} y={y-1} z={z+6} w={8} d={4} h={2} material="wool" />
    <Block x={x-1} y={y-3} z={z+6} w={4} d={8} h={2} material="wool" />
    <Block x={x} y={y} z={z+8} w={2} d={2} h={2} material="pink" />
  </span>
}

/** Every stone and body part is a six-sided cuboid, including the face details. */
export function RoomLoader() {
  return <div className="room-mountain" aria-hidden="true"><div className="room-mountain__world">
    <Block x={-4} y={-4} z={-8} w={136} d={136} h={8} material="grass" />
    {terrain.flatMap((row, y) => row.map((height, x) =>
      <Block key={`${x}-${y}`} x={x * 64} y={y * 64} z={0} w={63} d={63} h={height} material="grass" />))}
    {[[10,12,54],[110,10,54],[112,112,30],[12,116,8]].map(([x,y,z]) => <Flower key={`${x}-${y}`} x={x} y={y} z={z} />)}
    <div className="room-llama"><div className="room-llama__heading"><div className="room-llama__body">
      <Block x={-12} y={-14} z={9} w={24} d={30} h={21} material="wool" />
      <Block x={-10} y={-12} z={29} w={20} d={26} h={3} material="cream" />
      {[-9, 5].flatMap(x => [-10, 9].map(y => <span key={`${x}-${y}`} className="room-llama__leg">
        <Block x={x} y={y} z={2} w={5} d={6} h={11} material="wool" />
        <Block x={x} y={y} z={0} w={5} d={6} h={3} material="hoof" />
      </span>))}
      <Block x={-7} y={-15} z={25} w={14} d={12} h={21} material="wool" />
      <Block x={-11} y={-21} z={41} w={22} d={20} h={16} material="wool" />
      <Block x={-7} y={-25} z={42} w={14} d={5} h={7} material="cream" />
      <Block x={-3} y={-26} z={46} w={6} d={2} h={3} material="hoof" />
      {[-9, 5].map(x => <span key={x}>
        <Block x={x} y={-9} z={57} w={5} d={6} h={13} material="wool" />
        <Block x={x + 1} y={-9.5} z={59} w={3} d={1} h={8} material="pink" />
      </span>)}
      {[-11.5, 10.5].map(x => <span key={x}>
        <Block x={x} y={-18} z={50} w={1} d={4} h={4} material="eye" />
        <Block x={x - .1} y={-18} z={52} w={1.2} d={1.5} h={1.5} material="wool" />
        <Block x={x} y={-12} z={46} w={1} d={4} h={3} material="pink" />
      </span>)}
      <Block x={-4} y={16} z={23} w={8} d={8} h={8} material="wool" />
    </div></div></div>
  </div></div>
}
