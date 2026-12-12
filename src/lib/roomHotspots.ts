import type { TranslationKey } from '../i18n'
import { createLavenderGeometry } from './lavenderGeometry'
import { createTerrariumGeometry } from './terrariumGeometry'
import { createTeaBottleGeometry } from './teaBottleGeometry'
import type { RoomObjectGeometry } from './roomObjectRenderer'

export const LAVENDER_POSITION = [-.47, .70, 1.49] as const
export const LAVENDER_SCALE = .67

/** New inspectable objects register their bounds, accessible label and content here. */
type HotspotDefinition = {
  id: string
  createGeometry: () => RoomObjectGeometry
  position: readonly [number,number,number]
  scale: number
  preview: { centerY: number; extent: number }
  label: TranslationKey
  title: TranslationKey
  subtitle: TranslationKey
  paragraphs: readonly TranslationKey[]
  anchor: readonly [number,number,number]
  min: readonly [number,number,number]
  max: readonly [number,number,number]
}

export const ROOM_HOTSPOTS = [{
  id: 'lavender',
  createGeometry: createLavenderGeometry,
  position: LAVENDER_POSITION,
  scale: LAVENDER_SCALE,
  preview: { centerY: .86, extent: 1.05 },
  label: 'room_lavender_open',
  title: 'room_lavender_title',
  subtitle: 'room_lavender_subtitle',
  paragraphs: ['room_lavender_memory', 'room_lavender_discovery', 'room_lavender_meaning'],
  anchor: [-.47, 1.37, 1.49],
  min: [-.80, .70, 1.16],
  max: [-.14, 1.90, 1.82],
}, {
  id: 'terrarium',
  createGeometry: createTerrariumGeometry,
  position: [2.95, 1.65, -2.78],
  scale: .60,
  preview: { centerY: .86, extent: 1.05 },
  label: 'room_terrarium_open',
  title: 'room_terrarium_title',
  subtitle: 'room_terrarium_subtitle',
  paragraphs: ['room_terrarium_world', 'room_terrarium_people', 'room_terrarium_future'],
  anchor: [2.95, 2.20, -2.78],
  min: [2.54, 1.65, -3.19],
  max: [3.36, 2.70, -2.37],
}, {
  id: 'tea',
  createGeometry: createTeaBottleGeometry,
  position: [2.55, 1.65, -1.97],
  scale: .36,
  preview: { centerY: .95, extent: 1.15 },
  label: 'room_tea_open',
  title: 'room_tea_title',
  subtitle: 'room_tea_subtitle',
  paragraphs: ['room_tea_favorite', 'room_tea_memory'],
  anchor: [2.55, 1.97, -1.97],
  min: [2.42, 1.65, -2.10],
  max: [2.68, 2.34, -1.84],
}] as const satisfies readonly HotspotDefinition[]

export type RoomHotspot = typeof ROOM_HOTSPOTS[number]
export type RoomHotspotId = RoomHotspot['id']
