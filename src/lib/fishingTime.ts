export type FishingTimePhase = 'night' | 'dawn' | 'day' | 'dusk'

// Use the visitor's local clock, shared by the lake world and the fishing game.
export function getTimePhase(date = new Date()): FishingTimePhase {
  const hour = date.getHours()
  if (hour >= 5 && hour < 7) return 'dawn'
  if (hour >= 7 && hour < 17) return 'day'
  if (hour >= 17 && hour < 19) return 'dusk'
  return 'night'
}
