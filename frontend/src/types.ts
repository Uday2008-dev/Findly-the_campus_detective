export type ReportType = 'lost' | 'found'
export type ItemStatus = 'Lost' | 'Found' | 'Claimed' | 'Recovered'

export interface Badge {
  code: string
  name: string
  description: string
  icon: string
  earned: boolean
  threshold: number
}

export interface UserPublic {
  id: number
  name: string
  campus_zone: string
  avatar_color: string
  good_samaritan_score: number
  items_found_reported: number
  items_returned: number
  rank_title: string
  badges: Badge[]
}

export interface User extends UserPublic {
  email: string
  phone?: string | null
  bio: string
  items_reported: number
  successful_claims: number
  radar_enabled: boolean
  radar_radius_km: number
  radar_categories: string[]
  priority_alerts_only: boolean
  created_at: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  user: User
}

export interface Item {
  id: number
  user_id: number
  report_type: ReportType
  title: string
  category: string
  color: string
  brand: string
  description: string
  secret_detail_prompt: string
  has_secret_verification: boolean
  location_name: string
  latitude: number
  longitude: number
  event_time: string
  image_url: string
  status: ItemStatus
  is_priority: boolean
  contact_hint: string
  created_at: string
  updated_at: string
  distance_km?: number | null
  match_count: number
  claim_count: number
  reporter: UserPublic
}

export interface MatchBreakdown {
  category: number
  brand: number
  color: number
  description: number
  location: number
  time: number
}

export interface ItemMatch {
  id: number
  lost_item_id: number
  found_item_id: number
  overall_score: number
  distance_km: number
  breakdown: MatchBreakdown
  reasons: string[]
  status: string
  created_at: string
  counterpart: Item
}

export interface GlobalMatch {
  id: number
  overall_score: number
  distance_km: number
  reasons: string[]
  lost_item: Item
  found_item: Item
  breakdown: MatchBreakdown
}

export interface ItemCreatePayload {
  report_type: ReportType
  title: string
  category: string
  color: string
  brand: string
  description: string
  location_name: string
  latitude: number
  longitude: number
  event_time: string
  image_url: string
  secret_detail_prompt: string
  secret_detail_answer: string
  is_priority: boolean
  contact_hint: string
}

export interface ItemCreateResponse {
  item: Item
  matches: ItemMatch[]
  points_awarded: number
  new_badges: string[]
}

export interface Claim {
  id: number
  item_id: number
  claimant_id: number
  verification_answer: string
  proof_note: string
  match_hint: number
  status: 'pending' | 'approved' | 'rejected' | 'recovered'
  reviewer_note: string
  created_at: string
  resolved_at?: string | null
  claimant: UserPublic
  item_title: string
  item_report_type: ReportType
  item_status: ItemStatus
  item_image_url: string
  item_location_name: string
  is_owner_view: boolean
}

export interface AppNotification {
  id: number
  kind: 'match_alert' | 'nearby_alert' | 'priority_alert' | 'claim_update' | 'reward'
  title: string
  message: string
  item_id?: number | null
  match_id?: number | null
  claim_id?: number | null
  score?: number | null
  distance_km?: number | null
  is_priority: boolean
  is_read: boolean
  created_at: string
}

export interface LeaderboardEntry {
  rank: number
  user: UserPublic
  points_this_month: number
  total_badges: number
}

export interface PointEvent {
  id: number
  points: number
  reason: string
  item_id?: number | null
  created_at: string
}

export interface CommunityStats {
  total_reports: number
  active_lost: number
  active_found: number
  recovered_count: number
  recovery_rate: number
  active_matches: number
  community_members: number
  total_good_samaritan_points: number
}
