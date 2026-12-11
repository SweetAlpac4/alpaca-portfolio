import type { CSSProperties } from 'react'

function Block({ x, y, z, w = 28, d = 28, h = 24, wool = false }: {
  x: number; y: number; z: number; w?: number; d?: number; h?: number; wool?: boolean
}) {
  return <span className={`room-block${wool ? ' room-block--wool' : ''}`} style={{
    '--x': `${x}px`, '--y': `${y}px`, '--z': `${z}px`, '--w': `${w}px`, '--d': `${d}px`, '--h': `${h}px`,
  } as CSSProperties}><i /><i /><i /><i /><i /><i /></span>
}

/** CSS cuboids retain their depth while the llama climbs in world coordinates. */
export function RoomLoader() {
  return <div className="room-mountain" aria-hidden="true"><div className="room-mountain__world">
    {Array.from({ length: 4 }, (_, row) => Array.from({ length: 4 }, (_, col) => {
      const height = (4 - Math.max(row, col)) * 22
      return <Block key={`${row}-${col}`} x={col * 28} y={row * 28} z={0} h={height} />
    }))}
    <div className="room-llama">
      <Block x={-9} y={-13} z={10} w={18} d={26} h={15} wool />
      {[-7, 4].flatMap(x => [-10, 7].map(y => <Block key={`${x}-${y}`} x={x} y={y} z={0} w={4} d={5} h={13} wool />))}
      <Block x={-6} y={-14} z={22} w={12} d={9} h={20} wool />
      <Block x={-8} y={-19} z={38} w={16} d={14} h={11} wool />
      <Block x={-7} y={-10} z={49} w={4} d={4} h={10} wool />
      <Block x={3} y={-10} z={49} w={4} d={4} h={10} wool />
      <span className="room-llama__eye" />
    </div>
  </div></div>
}
