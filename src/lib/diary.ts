export type DiaryPage = { id: string; title: string; body: string }
export type Diary = { pages: DiaryPage[] }
export const DIARY_KEY = 'room_diary'
export const MAX_DIARY_PAGES = 100
export const MAX_DIARY_BODY = 12000

/** Public diary content is plain text, with stable page IDs and explicit size limits. */
export function parseDiary(value: unknown): Diary {
  if (value == null) return { pages: [] }
  if (typeof value !== 'object' || !('pages' in value) || !Array.isArray(value.pages) || value.pages.length > MAX_DIARY_PAGES) throw new Error('Invalid diary pages')
  const ids = new Set<string>()
  const pages = value.pages.map((page: unknown) => {
    if (!page || typeof page !== 'object' || !('id' in page) || !('title' in page) || !('body' in page)
      || typeof page.id !== 'string' || !page.id || page.id.length > 100 || ids.has(page.id)
      || typeof page.title !== 'string' || page.title.length > 120
      || typeof page.body !== 'string' || page.body.length > MAX_DIARY_BODY) throw new Error('Invalid diary page')
    ids.add(page.id)
    return { id: page.id, title: page.title, body: page.body }
  })
  return { pages }
}
