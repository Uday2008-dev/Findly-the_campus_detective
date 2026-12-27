import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Compass, Filter, List, Map as MapIcon, Plus, Radar, Search, X, Zap } from 'lucide-react'
import type { CommunityStats, Item } from '../types'
import { CAMPUS_CENTER, CATEGORIES } from '../lib/constants'
import { InteractiveMap } from '../components/InteractiveMap'
import { ItemCard } from '../components/ItemCard'

interface ExplorePageProps {
  items: Item[]
  stats: CommunityStats | null
  loading: boolean
  filters: {
    report_type: 'all' | 'lost' | 'found'
    category: string
    status: string
    q: string
    priority_only: boolean
    radius_km: number
  }
  onChangeFilters: (next: Partial<ExplorePageProps['filters']>) => void
  onOpenDetail: (item: Item) => void
  onStartReport: (type: 'lost' | 'found') => void
}

export function ExplorePage({
  items,
  stats,
  loading,
  filters,
  onChangeFilters,
  onOpenDetail,
  onStartReport,
}: ExplorePageProps) {
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [mobileView, setMobileView] = useState<'map' | 'list'>('map')
  const [showFilters, setShowFilters] = useState(false)

  const selectedItem = useMemo(() => items.find((i) => i.id === selectedId) || null, [items, selectedId])

  const hasActiveFilter =
    filters.report_type !== 'all' ||
    filters.category !== 'all' ||
    filters.status !== 'all' ||
    filters.priority_only ||
    Boolean(filters.q.trim())

  return (
    <div className="space-y-5">
      {/* Compact Hero + Live Community Metrics */}
      <section className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200/70 px-3 py-1 text-[11px] font-semibold text-teal-800 mb-2.5">
              <Radar className="w-3.5 h-3.5 animate-pulse" />
              IIT Patna · Bihta campus recovery network
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Lost. Found. <span className="text-teal-700">Connected.</span>
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Explore live lost and found reports on the interactive map, let Notification Radar surface smart matches, and verify claims safely.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onStartReport('lost')}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white px-4 py-2.5 text-sm font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" /> I Lost Something
            </button>
            <button
              type="button"
              onClick={() => onStartReport('found')}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 text-sm font-semibold shadow-sm transition"
            >
              <Compass className="w-4 h-4" /> I Found Something
            </button>
          </div>
        </div>

        {stats && (
          <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <MetricTile label="Active Lost" value={stats.active_lost} tone="orange" icon={<AlertTriangle className="w-4 h-4" />} />
            <MetricTile label="Active Found" value={stats.active_found} tone="teal" icon={<Compass className="w-4 h-4" />} />
            <MetricTile label="Radar Matches" value={stats.active_matches} tone="indigo" icon={<Zap className="w-4 h-4" />} />
            <MetricTile
              label="Recovered"
              value={stats.recovered_count}
              sub={`${stats.recovery_rate}% rate`}
              tone="emerald"
              icon={<CheckCircle2 className="w-4 h-4" />}
            />
          </div>
        )}
      </section>

      {/* Search & Filter Toolbar */}
      <section className="rounded-2xl bg-white border border-slate-200/90 p-3 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row gap-2.5 md:items-center">
          {/* Type segmented tabs */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 shrink-0">
            {(['all', 'lost', 'found'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onChangeFilters({ report_type: t })}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                  filters.report_type === t
                    ? t === 'lost'
                      ? 'bg-orange-600 text-white shadow-xs'
                      : t === 'found'
                        ? 'bg-teal-700 text-white shadow-xs'
                        : 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'all' ? 'All Reports' : t}
              </button>
            ))}
          </div>

          {/* Search input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => onChangeFilters({ q: e.target.value })}
              placeholder="Search brand, item, color, or location (e.g. AirPods, Library, Fossil)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-sm focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
            {filters.q && (
              <button
                type="button"
                onClick={() => onChangeFilters({ q: '' })}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={filters.category}
              onChange={(e) => onChangeFilters({ category: e.target.value })}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-teal-600 focus:outline-none"
            >
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                showFilters || filters.priority_only || filters.status !== 'all'
                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-3.5 h-3.5" /> More
            </button>

            <div className="lg:hidden inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMobileView('map')}
                className={`p-1.5 rounded-lg ${mobileView === 'map' ? 'bg-white shadow-xs text-teal-700' : 'text-slate-500'}`}
                aria-label="Map view"
              >
                <MapIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setMobileView('list')}
                className={`p-1.5 rounded-lg ${mobileView === 'list' ? 'bg-white shadow-xs text-teal-700' : 'text-slate-500'}`}
                aria-label="List view"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 font-medium text-slate-700">
              Status
              <select
                value={filters.status}
                onChange={(e) => onChangeFilters({ status: e.target.value })}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="all">Any status</option>
                <option value="Lost">Lost</option>
                <option value="Found">Found</option>
                <option value="Claimed">Claimed</option>
                <option value="Recovered">Recovered</option>
              </select>
            </label>

            <label className="flex items-center gap-2 font-medium text-slate-700">
              Radar radius: <span className="font-bold text-teal-700 tabular-nums">{filters.radius_km.toFixed(1)} km</span>
              <input
                type="range"
                min={0.5}
                max={10}
                step={0.5}
                value={filters.radius_km}
                onChange={(e) => onChangeFilters({ radius_km: parseFloat(e.target.value) })}
                className="accent-teal-700 w-28"
              />
            </label>

            <label className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.priority_only}
                onChange={(e) => onChangeFilters({ priority_only: e.target.checked })}
                className="rounded accent-rose-600"
              />
              Priority alerts only (IDs, wallets, keys)
            </label>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={() =>
                  onChangeFilters({
                    report_type: 'all',
                    category: 'all',
                    status: 'all',
                    q: '',
                    priority_only: false,
                    radius_km: 2.5,
                  })
                }
                className="ml-auto font-semibold text-rose-600 hover:text-rose-700"
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </section>

      {/* Split Map + Feed Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Feed Column */}
        <div className={`lg:col-span-5 space-y-3 ${mobileView === 'map' ? 'hidden lg:block' : 'block'}`}>
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {loading ? 'Loading reports...' : `${items.length} report${items.length === 1 ? '' : 's'} in range`}
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-600" /> Lost</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-teal-700" /> Found</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Recovered</span>
            </div>
          </div>

          <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
            {items.length === 0 && !loading ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
                <Compass className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                <p className="text-sm font-semibold text-slate-700">No items match your current filters</p>
                <p className="text-xs text-slate-500 mt-1">Try widening the Radar radius or clearing your search.</p>
              </div>
            ) : (
              items.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  selected={item.id === selectedId}
                  onClick={() => setSelectedId(item.id)}
                  onOpenDetail={() => onOpenDetail(item)}
                />
              ))
            )}
          </div>
        </div>

        {/* Sticky Interactive Map Column */}
        <div className={`lg:col-span-7 lg:sticky lg:top-20 space-y-3 ${mobileView === 'list' ? 'hidden lg:block' : 'block'}`}>
          <InteractiveMap
            items={items}
            selectedItemId={selectedId}
            onSelectItem={(item) => setSelectedId(item.id)}
            radarCenter={CAMPUS_CENTER}
            radarRadiusKm={filters.radius_km}
            heightClass="h-[520px] lg:h-[600px]"
          />

          {selectedItem && (
            <div className="rounded-2xl bg-white border border-teal-200 p-3.5 shadow-sm flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                  Selected Pin · {selectedItem.status}
                </p>
                <p className="text-sm font-bold text-slate-900 truncate">{selectedItem.title}</p>
                <p className="text-xs text-slate-500 truncate">{selectedItem.location_name}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenDetail(selectedItem)}
                className="shrink-0 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 text-xs font-semibold transition"
              >
                Inspect & Claim
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function MetricTile({
  label,
  value,
  sub,
  tone,
  icon,
}: {
  label: string
  value: number
  sub?: string
  tone: 'orange' | 'teal' | 'indigo' | 'emerald'
  icon: React.ReactNode
}) {
  const palette = {
    orange: 'bg-orange-50 text-orange-700 border-orange-100',
    teal: 'bg-teal-50 text-teal-700 border-teal-100',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  }[tone]

  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 flex items-center gap-3">
      <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${palette}`}>{icon}</div>
      <div className="min-w-0">
        <div className="flex items-baseline gap-1.5">
          <span className="font-display text-lg font-bold text-slate-900 tabular-nums">{value}</span>
          {sub && <span className="text-[11px] font-medium text-emerald-700">{sub}</span>}
        </div>
        <div className="text-[11px] font-medium text-slate-500 leading-tight">{label}</div>
      </div>
    </div>
  )
}
