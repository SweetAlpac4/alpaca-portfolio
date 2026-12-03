export const DEFAULT_OVERWORLD_ROLES = [
  'IoT Developer',
  'Cybersecurity Enthusiast',
  'Ado Enjoyer',
  'Radiohead Listener',
  'Alpaca Fans #1',
  'Yang Mulia Maha Kaisar Alpaca',
  'I love Laufey',
  'Waterloo University Prepare Yourself for Me',
  'HIDUP JOK- motor',
]

export function readOverworldRoles(role: unknown): string[] {
  const titles = (role as { overworld_titles?: unknown } | null)?.overworld_titles
  if (!Array.isArray(titles)) return DEFAULT_OVERWORLD_ROLES
  const valid = titles.flatMap((title) =>
    typeof title === 'string' && title.trim() ? [title.trim()] : [],
  )
  return valid.length ? valid : DEFAULT_OVERWORLD_ROLES
}
