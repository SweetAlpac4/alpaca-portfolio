import { useQuery, useQueryClient } from '@tanstack/react-query'
import { compressImage } from '../lib/imageCompression'
import { MEDIA_BUCKET, supabase } from '../lib/supabase'

export type AdminRow = Record<string, unknown>

function client() {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

export async function fetchTable(
  table: string,
  order: string | null = 'sort_order',
): Promise<AdminRow[]> {
  let request = client().from(table).select('*')
  if (order) request = request.order(order, { ascending: true }).order('id', { ascending: true })
  const { data, error } = await request
  if (error) throw error
  return (data ?? []) as AdminRow[]
}

export async function fetchSingle(table: string): Promise<AdminRow | null> {
  const { data, error } = await client()
    .from(table)
    .select('*')
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return (data as AdminRow | null) ?? null
}

export async function upsertRow(
  table: string,
  row: AdminRow,
): Promise<void> {
  const { error } = await client().from(table).upsert(row)
  if (error) throw error
}

export async function deleteRow(table: string, id: string): Promise<void> {
  const { error } = await client().from(table).delete().eq('id', id)
  if (error) throw error
}

export async function reorderRows(
  table: string,
  rows: AdminRow[],
  from: number,
  to: number,
): Promise<void> {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= rows.length || to < 0 || to >= rows.length || from === to) return
  const next = [...rows]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  const { error } = await client().rpc('reorder_portfolio_rows', {
    entity: table,
    ordered_ids: next.map(row => row.id),
    expected_ids: rows.map(row => row.id),
  })
  if (error?.code === 'PGRST202') throw new Error('Reordering needs the atomic_admin_reorder database migration. No rows were changed.')
  if (error) throw error
}

export async function fetchSettingsMap(): Promise<Record<string, unknown>> {
  const rows = await fetchTable('settings', null)
  const map: Record<string, unknown> = {}
  for (const row of rows) {
    const key = row.key
    if (typeof key === 'string') map[key] = row.value
  }
  return map
}

export async function saveSetting(key: string, value: unknown): Promise<void> {
  const { error } = await client()
    .from('settings')
    .upsert({ key, value }, { onConflict: 'key' })
  if (error) throw error
}

type DiscoveryApplication = { player_id: string; display_name: string; submitted_at: string }

export async function fetchDiscoveryReviewQueue(): Promise<DiscoveryApplication[]> {
  const { data, error } = await client().rpc('discovery_review_queue')
  if (error) throw error
  return data ?? []
}

export async function reviewDiscoveryApplication(applicant: string, approve: boolean): Promise<number> {
  const { data, error } = await client().rpc('review_discovery_application', { applicant, approve })
  if (error) throw error
  return data
}

export async function uploadImage(file: File, folder: string): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File must be an image')
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image is too large (max 12 MB)')
  }
  const blob = await compressImage(file)
  const path = `${folder}/${crypto.randomUUID()}.webp`
  const { error } = await client()
    .storage.from(MEDIA_BUCKET)
    .upload(path, blob, { contentType: 'image/webp', upsert: false })
  if (error) throw error
  const { data } = client().storage.from(MEDIA_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

export function useEntity(table: string, order: string | null = 'sort_order') {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['admin', table],
    queryFn: () => fetchTable(table, order),
  })

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', table] })
    await queryClient.invalidateQueries({ queryKey: ['site-content'] })
  }

  return { ...query, rows: query.data ?? [], invalidate }
}
