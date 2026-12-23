import { createRoomGeometry } from './roomGeometry'
import { createRoomTerrain } from './roomTerrain'
import { ROOM_HOTSPOTS } from './roomHotspots'

const room = createRoomGeometry()
const terrain = createRoomTerrain()
const transfer: Transferable[] = [room.vertices.buffer, room.indices.buffer, room.lightUvs.buffer,
  room.atlas.buffer, terrain.vertices.buffer, terrain.atlas.buffer]
// The diary uses a DOM canvas and the document's fonts.
const objects = ROOM_HOTSPOTS.map(hotspot => {
  if (hotspot.id === 'diary') return null
  const geometry = hotspot.createGeometry()
  if (geometry instanceof Float32Array) transfer.push(geometry.buffer)
  else transfer.push(geometry.opaque.buffer, geometry.glass.buffer)
  return geometry
})
self.postMessage({ room, terrain, objects }, { transfer })
