import type {
  AppNotification,
  AuthResponse,
  Claim,
  CommunityStats,
  GlobalMatch,
  Item,
  ItemCreatePayload,
  ItemCreateResponse,
  ItemMatch,
  LeaderboardEntry,
  PointEvent,
  User,
} from '../types'

const TOKEN_KEY = 'findly_access_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers = new Headers(options.headers || {})
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(path, { ...options, headers })
  if (res.status === 204) return undefined as T

  let body: unknown = null
  try {
    body = await res.json()
  } catch {
    body = null
  }

  if (!res.ok) {
    const detail =
      body && typeof body === 'object' && 'detail' in body
        ? String((body as { detail: unknown }).detail)
        : `Request failed (${res.status})`
    throw new Error(detail)
  }
  return body as T
}

export const api = {
  // Auth
  register: (payload: { name: string; email: string; password: string; campus_zone: string }) =>
    request<AuthResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request<User>('/api/auth/me'),
  updateMe: (payload: Partial<User>) =>
    request<User>('/api/auth/me', { method: 'PATCH', body: JSON.stringify(payload) }),
  myPoints: () => request<PointEvent[]>('/api/auth/me/points'),

  // Items
  listItems: (params: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all' && v !== false) {
        qs.set(k, String(v))
      }
    })
    const query = qs.toString()
    return request<Item[]>(`/api/items${query ? `?${query}` : ''}`)
  },
  getItem: (id: number) => request<Item>(`/api/items/${id}`),
  createItem: (payload: ItemCreatePayload) =>
    request<ItemCreateResponse>('/api/items', { method: 'POST', body: JSON.stringify(payload) }),
  updateItem: (id: number, payload: Partial<Item>) =>
    request<Item>(`/api/items/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteItem: (id: number) => request<void>(`/api/items/${id}`, { method: 'DELETE' }),
  itemMatches: (id: number, recompute = false) =>
    request<ItemMatch[]>(`/api/items/${id}/matches${recompute ? '?recompute=true' : ''}`),
  uploadImage: async (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<{ image_url: string }>('/api/items/upload-image', { method: 'POST', body: form })
  },

  // Claims
  listClaims: () => request<Claim[]>('/api/claims'),
  listItemClaims: (itemId: number) => request<Claim[]>(`/api/claims/item/${itemId}`),
  submitClaim: (payload: { item_id: number; verification_answer: string; proof_note: string }) =>
    request<Claim>('/api/claims', { method: 'POST', body: JSON.stringify(payload) }),
  reviewClaim: (claimId: number, payload: { status: 'approved' | 'rejected' | 'recovered'; reviewer_note?: string }) =>
    request<Claim>(`/api/claims/${claimId}/review`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Notification Radar
  listNotifications: (unreadOnly = false) =>
    request<AppNotification[]>(`/api/radar/notifications${unreadOnly ? '?unread_only=true' : ''}`),
  unreadCount: () => request<{ unread_count: number }>('/api/radar/unread-count'),
  markRead: (id: number) => request<{ ok: boolean }>(`/api/radar/notifications/${id}/read`, { method: 'POST' }),
  markAllRead: () => request<{ ok: boolean }>('/api/radar/notifications/read-all', { method: 'POST' }),
  updateRadarPrefs: (payload: {
    radar_enabled: boolean
    radar_radius_km: number
    radar_categories: string[]
    priority_alerts_only: boolean
  }) => request('/api/radar/preferences', { method: 'PUT', body: JSON.stringify(payload) }),
  topMatches: () => request<GlobalMatch[]>('/api/radar/top-matches'),

  // Community
  stats: () => request<CommunityStats>('/api/community/stats'),
  leaderboard: () => request<LeaderboardEntry[]>('/api/community/leaderboard'),
}

export function openRadarWebSocket(
  token: string,
  onNotification: (n: AppNotification) => void,
  onStatus?: (connected: boolean) => void,
): WebSocket {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const url = `${proto}//${window.location.host}/api/radar/ws?token=${encodeURIComponent(token)}`
  const ws = new WebSocket(url)

  ws.onopen = () => onStatus?.(true)
  ws.onclose = () => onStatus?.(false)
  ws.onerror = () => onStatus?.(false)
  ws.onmessage = (evt) => {
    try {
      const msg = JSON.parse(evt.data)
      if (msg.type === 'notification' && msg.data) {
        onNotification(msg.data as AppNotification)
      }
    } catch {
      // ignore malformed frames
    }
  }
  return ws
}
