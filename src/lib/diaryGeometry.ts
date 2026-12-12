import type { RoomObjectGeometry } from './roomObjectRenderer'

/** A leather cover over the existing baked book; its page block and shadow stay in place. */
export function createDiaryGeometry(): RoomObjectGeometry {
  const texture = document.createElement('canvas')
  texture.width = 512; texture.height = 384
  const ctx = texture.getContext('2d')
  if (!ctx) return new Float32Array()
  ctx.fillStyle = '#385337'; ctx.fillRect(0, 0, 512, 384)
  ctx.fillStyle = '#283f29'; ctx.fillRect(0, 0, 28, 384)
  ctx.strokeStyle = '#b9a164'; ctx.lineWidth = 3; ctx.strokeRect(47, 25, 438, 334)
  ctx.lineWidth = 1; ctx.strokeRect(53, 31, 426, 322)
  ctx.textAlign = 'center'; ctx.fillStyle = '#d2bb7a'; ctx.font = '36px Georgia, serif'
  ctx.fillText('D I A R Y', 266, 180)
  ctx.fillRect(218, 204, 96, 2)
  const vertices: number[] = [], uvs: number[] = []
  const corners = [[-.26,.074,-.195],[.26,.074,-.195],[.26,.074,.195],[-.26,.074,.195]]
  const uv = [[0,0],[1,0],[1,1],[0,1]]
  for (const i of [0,3,2,0,2,1]) { vertices.push(...corners[i],0,1,0,1,1,1); uvs.push(...uv[i]) }
  return { opaque: new Float32Array(), glass: new Float32Array(), label: { vertices: new Float32Array(vertices), uvs: new Float32Array(uvs), texture } }
}
