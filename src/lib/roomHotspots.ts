import { createSpeakerGeometry } from './speakerGeometry'
import { createDiaryGeometry } from './diaryGeometry'
import { createShipGeometry } from './shipGeometry'
import type { TranslationKey } from '../i18n'
import { createLavenderGeometry } from './lavenderGeometry'
import { createTerrariumGeometry } from './terrariumGeometry'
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
  id: 'music', createGeometry: createSpeakerGeometry,
  position: [.23, 1.65, -2.5], scale: 1,
  preview: { centerY: .2, extent: .5 },
  label: 'room_music_open', title: 'room_music_title', subtitle: 'room_music_title', paragraphs: [],
  anchor: [.23, 1.9, -2.5], min: [-.06, 1.65, -2.79], max: [.52, 2.23, -2.21],
}, {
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
  id: 'ship', createGeometry: createShipGeometry,
  position: [2.55, 1.65, -1.97], scale: .36,
  preview: { centerY: 1, extent: 1.25 },
  label: 'room_ship_open', title: 'room_ship_title', subtitle: 'room_ship_subtitle',
  paragraphs: ['room_ship_paradox', 'room_ship_twist', 'room_ship_reason'],
  anchor: [2.55, 2.02, -1.97], min: [2.16, 1.65, -2.10], max: [3.02, 2.37, -1.84],
}, {
  // Keep the baked book and add a thin, titled diary cover.
  id: 'diary', createGeometry: createDiaryGeometry,
  position: [-1.01, .74, 1.86], scale: 1,
  preview: { centerY: 0, extent: 1 },
  label: 'room_diary_open', title: 'room_diary_title', subtitle: 'room_diary_title', paragraphs: [],
  anchor: [-1.01, .79, 1.86], min: [-1.27, .70, 1.665], max: [-.75, .82, 2.055],
}] as const satisfies readonly HotspotDefinition[]

export type RoomHotspot = typeof ROOM_HOTSPOTS[number]
export type RoomHotspotId = RoomHotspot['id']
