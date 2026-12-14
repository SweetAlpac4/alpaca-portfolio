import { validMediaPath } from '../../supabase/functions/_shared/media-path.ts'
import { contentUrl } from './contentUrl.ts'

const referencePrefix = '/portfolio-media/'
const legacyPath = '/storage/v1/object/public/media/'

export function mediaReference(path: string): string {
  return `${referencePrefix}${path}`
}

export function mediaObjectPath(value: unknown, projectUrl: string | undefined): string | null {
  const url = contentUrl(value)
  if (!url) return null

  const legacyPrefix = projectUrl ? `${projectUrl.replace(/\/+$/, '')}${legacyPath}` : null
  const prefix = url.startsWith(referencePrefix) ? referencePrefix : legacyPrefix
  if (!prefix || !url.startsWith(prefix)) return null

  const path = url.slice(prefix.length)
  return validMediaPath(path) ? path : null
}

export function publishedMediaUrl(value: unknown, projectUrl: string | undefined): string | null {
  const path = mediaObjectPath(value, projectUrl)
  if (!path) return contentUrl(value)
  if (!projectUrl) return null
  const url = new URL('/functions/v1/portfolio-media', projectUrl)
  url.searchParams.set('path', path)
  return url.href
}
