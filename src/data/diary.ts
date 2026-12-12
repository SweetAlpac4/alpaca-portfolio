import { supabase } from '../lib/supabase'
import { DIARY_KEY, parseDiary, type Diary } from '../lib/diary'

export async function fetchDiary(): Promise<Diary> {
  if (!supabase) return { pages: [] }
  const { data, error } = await supabase.from('settings').select('value').eq('key', DIARY_KEY).maybeSingle()
  if (error) throw error
  return parseDiary(data?.value)
}
