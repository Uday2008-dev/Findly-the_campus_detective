// IIT Patna (Bihta campus) center
export const CAMPUS_CENTER: [number, number] = [25.5368, 84.8512]

export const CATEGORIES = [
  'Electronics',
  'Wallets',
  'Keys',
  'Documents',
  'Bags',
  'Bottles',
  'Eyewear',
  'Jewelry',
  'Books',
  'Clothing',
  'Accessories',
] as const

export const COLORS = [
  { name: 'Black', hex: '#1E293B' },
  { name: 'White', hex: '#F8FAFC' },
  { name: 'Grey', hex: '#64748B' },
  { name: 'Silver', hex: '#94A3B8' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Navy', hex: '#1E3A8A' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Green', hex: '#16A34A' },
  { name: 'Olive', hex: '#65A30D' },
  { name: 'Brown', hex: '#92400E' },
  { name: 'Yellow', hex: '#CA8A04' },
  { name: 'Orange', hex: '#EA580C' },
  { name: 'Purple', hex: '#7C3AED' },
  { name: 'Pink', hex: '#DB2777' },
] as const

export const CAMPUS_LANDMARKS = [
  { name: 'Central Library', lat: 25.53615, lng: 84.85029 },
  { name: 'Tutorial Block', lat: 25.53275, lng: 84.85176 },
  { name: 'Block 3 (Academic)', lat: 25.53412, lng: 84.85157 },
  { name: 'Nescafé', lat: 25.53392, lng: 84.85116 },
  { name: 'Auditorium', lat: 25.53551, lng: 84.85310 },
  { name: 'Student Activity Centre', lat: 25.53709, lng: 84.85068 },
  { name: 'Gymkhana & Badminton Hall', lat: 25.54004, lng: 84.84953 },
  { name: 'Kalam Hostel', lat: 25.54115, lng: 84.85100 },
  { name: 'Aryabhatta Hostel', lat: 25.54131, lng: 84.85279 },
  { name: 'C.V. Raman Hostel', lat: 25.53963, lng: 84.85245 },
  { name: 'Asima Hostel', lat: 25.53771, lng: 84.84918 },
  { name: 'Bake O Mocha', lat: 25.53777, lng: 84.85019 },
] as const

export const DEMO_ACCOUNTS = [
  { name: 'Aarav Mehta', email: 'aarav@findly.app', role: 'Trusted Beacon · 365 pts' },
  { name: 'Priya Sharma', email: 'priya@findly.app', role: 'Campus Guardian · 240 pts' },
  { name: 'Rohan Kulkarni', email: 'rohan@findly.app', role: 'Kind Neighbor · 145 pts' },
  { name: 'Ananya Nair', email: 'ananya@findly.app', role: 'Active Finder · 85 pts' },
] as const

export function timeAgo(iso: string): string {
  const date = new Date(iso.endsWith('Z') ? iso : `${iso}Z`)
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function formatDistance(km?: number | null): string {
  if (km === undefined || km === null) return ''
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${km.toFixed(1)} km`
}

export function colorHex(colorName: string): string {
  const match = COLORS.find((c) => colorName.toLowerCase().includes(c.name.toLowerCase()))
  return match ? match.hex : '#64748B'
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('')
}
