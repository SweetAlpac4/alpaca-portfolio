import { supabase } from './supabase'

export const SIGNAL = 'QWxsIEhhaWwgVGhlIEdyZWF0IEVtcGVycm9yIEFscGFjYQ=='
export const KEY_PHRASE = "There's no need to be afraid of the dark. Alpaca will always be with you."

export const isLocalProtocol = import.meta.env.DEV &&
  ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)

export const DISCOVERY_HALL_QUERY_KEY = ['discovery-hall'] as const

const tokenPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

export type HallEntry = { ticket: number; display_name: string }

export async function redeemDiscoveryClaim(value: string, name: string) {
  const claim_token = value.trim().toLowerCase()
  const requested_name = name.trim()
  if (!tokenPattern.test(claim_token)) throw new Error('Enter a valid claim token.')
  if (!requested_name || Array.from(requested_name).length > 32 || /\p{Cc}/u.test(requested_name)) {
    throw new Error('Enter a display name between 1 and 32 characters.')
  }
  if (!supabase) throw new Error('The discovery registry is offline.')
  const { data, error } = await supabase.rpc('redeem_discovery_claim', { claim_token, requested_name })
  if (error) throw error
  if (typeof data !== 'number' || !Number.isInteger(data) || data < -1 || data > 10) {
    throw new Error('The discovery registry returned an invalid status.')
  }
  return data
}

export async function getDiscoveryHall(): Promise<HallEntry[]> {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('discovery_hall')
  if (error) throw error
  return data as HallEntry[]
}

export function discoveryError(error: unknown) {
  return error && typeof error === 'object' && 'message' in error
    ? String(error.message)
    : 'The signal was interrupted. Try again.'
}
