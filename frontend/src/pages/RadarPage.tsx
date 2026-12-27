import { useState } from 'react'
import { Check, MapPin, Radar, Settings2, Zap } from 'lucide-react'
import type { GlobalMatch, Item, User } from '../types'
import { CATEGORIES, formatDistance } from '../lib/constants'
import { api } from '../lib/api'
import { InteractiveMap } from '../components/InteractiveMap'
import { MatchScoreBreakdown } from '../components/MatchScoreBar'

interface RadarPageProps {
  user: User | null
  matches: GlobalMatch[]
  wsConnected: boolean
  onOpenItem: (item: Item) => void
  onUserUpdated: (user: User) => void
  onRequireAuth: () => void
}

export function RadarPage({
  user,
  matches,
  wsConnected,
  onOpenItem,
  onUserUpdated,
  onRequireAuth,
}: RadarPageProps) {
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(matches[0]?.id ?? null)
  const [enabled, setEnabled] = useState(user?.radar_enabled ?? true)
  const [radius, setRadius] = useState(user?.radar_radius_km ?? 3.0)
  const [prioOnly, setPrioOnly] = useState(user?.priority_alerts_only ?? false)
  const [cats, setCats] = useState<string[]>(user?.radar_categories ?? [])
  const [saving, setSaving] = useState(false)
  const [savedToast, setSavedToast] = useState(false)

  const activeMatch = matches.find((m) => m.id === selectedMatchId) || matches[0] || null

  function toggleCategory(c: string) {
    setCats((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]))
  }

  async function savePrefs() {
    if (!user) {
      onRequireAuth()
      return
    }
    setSaving(true)
    try {
      await api.updateRadarPrefs({
        radar_enabled: enabled,
        radar_radius_km: radius,
        radar_categories: cats,
        priority_alerts_only: prioOnly,
      })
      const refreshed = await api.me()
      onUserUpdated(refreshed)
      setSavedToast(true)
      window.setTimeout(() => setSavedToast(false), 2500)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-900 text-white p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur px-3 py-1 text-[11px] font-semibold text-teal-100 mb-2">
            <span className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-300 animate-pulse' : 'bg-amber-300'}`} />
            {wsConnected ? 'Notification Radar Active (Live WebSocket)' : 'Notification Radar Active'}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Smart Item Matching & Radar
          </h1>
          <p className="mt-1.5 text-sm text-teal-100/90">
            FINDLY continuously pairs lost and found reports using category, color family, brand, text similarity, Haversine distance, and time decay.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3 text-center">
            <div className="font-display text-2xl font-extrabold tabular-nums">{matches.length}</div>
            <div className="text-[11px] text-teal-100">Active Pairs</div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3 text-center">
            <div className="font-display text-2xl font-extrabold tabular-nums">
              {matches.length ? `${Math.round(matches[0].overall_score * 100)}%` : '—'}
            </div>
            <div className="text-[11px] text-teal-100">Top Confidence</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Detected Matches List */}
        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-1">
            Detected Lost ↔ Found Pairs
          </h2>

          {matches.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
              <Radar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No active matches yet</p>
              <p className="text-xs text-slate-500 mt-1">Once opposite lost/found reports share attributes nearby, they appear here automatically.</p>
            </div>
          ) : (
            matches.map((m) => {
              const isSelected = activeMatch?.id === m.id
              return (
                <article
                  key={m.id}
                  onClick={() => setSelectedMatchId(m.id)}
                  className={`rounded-2xl bg-white border p-4 sm:p-5 transition cursor-pointer space-y-3.5 ${
                    isSelected
                      ? 'border-teal-600 ring-2 ring-teal-600/15 shadow-md'
                      : 'border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-700 text-white px-3 py-1 text-xs font-bold tabular-nums">
                        <Zap className="w-3.5 h-3.5" /> {Math.round(m.overall_score * 100)}% Match
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {formatDistance(m.distance_km)} apart
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenItem(m.lost_item)
                      }}
                      className="rounded-xl border border-orange-200 bg-orange-50/50 p-3 text-left hover:bg-orange-50 transition"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-orange-700">Lost Report</span>
                      <p className="mt-1 text-sm font-semibold text-slate-900 line-clamp-1">{m.lost_item.title}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{m.lost_item.location_name}</p>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenItem(m.found_item)
                      }}
                      className="rounded-xl border border-teal-200 bg-teal-50/50 p-3 text-left hover:bg-teal-50 transition"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">Found Report</span>
                      <p className="mt-1 text-sm font-semibold text-slate-900 line-clamp-1">{m.found_item.title}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{m.found_item.location_name}</p>
                    </button>
                  </div>

                  {m.reasons.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.reasons.map((r) => (
                        <span key={r} className="rounded-full bg-slate-100 text-slate-700 px-2.5 py-0.5 text-[11px] font-medium">
                          {r}
                        </span>
                      ))}
                    </div>
                  )}

                  <MatchScoreBreakdown breakdown={m.breakdown} />
                </article>
              )
            })
          )}
        </div>

        {/* Right: Pair Distance Map + Personal Radar Preferences */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          {activeMatch && (
            <div className="rounded-3xl bg-white border border-slate-200 p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="font-display font-bold text-sm text-slate-900">Proximity Vector</h3>
                <span className="text-xs font-semibold text-teal-700 tabular-nums">
                  {formatDistance(activeMatch.distance_km)} separation
                </span>
              </div>
              <InteractiveMap
                items={[activeMatch.lost_item, activeMatch.found_item]}
                pairItems={[activeMatch.lost_item, activeMatch.found_item]}
                heightClass="h-[260px]"
              />
            </div>
          )}

          <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-teal-700" />
              <h3 className="font-display font-bold text-sm text-slate-900">Personal Radar Settings</h3>
            </div>

            <label className="flex items-center justify-between text-sm font-medium text-slate-800 cursor-pointer">
              <span>Enable Notification Radar</span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="w-4 h-4 accent-teal-700"
              />
            </label>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                <span>Alert radius</span>
                <span className="font-bold text-teal-700 tabular-nums">{radius.toFixed(1)} km</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={15}
                step={0.5}
                value={radius}
                onChange={(e) => setRadius(parseFloat(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>

            <label className="flex items-center justify-between text-xs font-medium text-slate-700 cursor-pointer">
              <span>Only send Priority alerts (IDs, keys, wallets)</span>
              <input
                type="checkbox"
                checked={prioOnly}
                onChange={(e) => setPrioOnly(e.target.checked)}
                className="accent-rose-600"
              />
            </label>

            <div>
              <p className="text-xs font-medium text-slate-700 mb-2">Watch categories (empty = all)</p>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => {
                  const active = cats.includes(c)
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleCategory(c)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                        active
                          ? 'border-teal-700 bg-teal-50 text-teal-900'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {c}
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={savePrefs}
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white py-2.5 text-xs font-bold transition disabled:opacity-60"
            >
              {savedToast ? (
                <>
                  <Check className="w-4 h-4" /> Radar Preferences Saved
                </>
              ) : (
                'Save Radar Preferences'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
