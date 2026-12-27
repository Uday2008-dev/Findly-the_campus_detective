import { AlertTriangle, CheckCircle2, Clock, MapPin, Zap } from 'lucide-react'
import type { Item } from '../types'
import { colorHex, formatDistance, timeAgo } from '../lib/constants'
import { CategoryIcon, categoryGradient } from './Icons'

interface ItemCardProps {
  item: Item
  selected?: boolean
  onClick?: () => void
  onOpenDetail?: () => void
  compact?: boolean
}

export function StatusPill({ status, reportType }: { status: Item['status']; reportType: Item['report_type'] }) {
  if (status === 'Recovered') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 px-2 py-0.5 text-[11px] font-semibold">
        <CheckCircle2 className="w-3 h-3" /> Recovered
      </span>
    )
  }
  if (status === 'Claimed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200 px-2 py-0.5 text-[11px] font-semibold">
        Claimed
      </span>
    )
  }
  if (reportType === 'lost') {
    return (
      <span className="inline-flex items-center rounded-full bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-200 px-2 py-0.5 text-[11px] font-semibold">
        Lost
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded-full bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200 px-2 py-0.5 text-[11px] font-semibold">
      Found
    </span>
  )
}

export function ItemCard({ item, selected, onClick, onOpenDetail, compact = false }: ItemCardProps) {
  return (
    <article
      onClick={onClick}
      className={`group rounded-2xl border bg-white p-3.5 transition-all cursor-pointer ${
        selected
          ? 'border-teal-600 ring-2 ring-teal-600/15 shadow-md'
          : 'border-slate-200/90 hover:border-slate-300 hover:shadow-sm'
      }`}
    >
      <div className="flex gap-3.5">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.title}
            className={`${compact ? 'w-16 h-16' : 'w-20 h-20'} shrink-0 rounded-xl object-cover border border-slate-100`}
          />
        ) : (
          <div
            className={`${compact ? 'w-16 h-16' : 'w-20 h-20'} shrink-0 rounded-xl bg-gradient-to-br ${categoryGradient(item.category, item.report_type)} border border-black/5 flex flex-col items-center justify-center gap-1`}
          >
            <CategoryIcon category={item.category} className="w-6 h-6" />
            <span className="text-[10px] font-medium opacity-80">{item.category}</span>
          </div>
        )}

        <div className="min-w-0 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center flex-wrap gap-1.5 mb-1">
              <StatusPill status={item.status} reportType={item.report_type} />
              {item.is_priority && item.status !== 'Recovered' && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200 px-2 py-0.5 text-[10px] font-semibold">
                  <AlertTriangle className="w-2.5 h-2.5" /> Priority
                </span>
              )}
              {item.match_count > 0 && item.status !== 'Recovered' && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-teal-600 text-white px-2 py-0.5 text-[10px] font-semibold">
                  <Zap className="w-2.5 h-2.5" /> {item.match_count} match{item.match_count > 1 ? 'es' : ''}
                </span>
              )}
            </div>

            <h3 className="font-semibold text-sm text-slate-900 leading-snug line-clamp-1 group-hover:text-teal-700 transition-colors">
              {item.title}
            </h3>

            <div className="mt-1 flex items-center flex-wrap gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-slate-300"
                  style={{ backgroundColor: colorHex(item.color) }}
                />
                {item.color}
              </span>
              {item.brand && <span className="font-medium text-slate-600">{item.brand}</span>}
              {item.distance_km !== undefined && item.distance_km !== null && (
                <span className="text-teal-700 font-medium">{formatDistance(item.distance_km)}</span>
              )}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px] text-slate-500">
            <span className="inline-flex items-center gap-1 min-w-0 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{item.location_name}</span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
              <Clock className="w-3 h-3 text-slate-400" />
              {timeAgo(item.event_time)}
            </span>
          </div>
        </div>
      </div>

      {onOpenDetail && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span
              className="w-5 h-5 rounded-full text-white text-[9px] font-bold flex items-center justify-center"
              style={{ backgroundColor: item.reporter.avatar_color }}
            >
              {item.reporter.name.slice(0, 1)}
            </span>
            <span className="truncate max-w-[140px]">{item.reporter.name}</span>
            <span className="text-slate-300">·</span>
            <span className="tabular-nums font-medium text-amber-700">{item.reporter.good_samaritan_score} pts</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenDetail()
            }}
            className="text-xs font-semibold text-teal-700 hover:text-teal-900"
          >
            View details →
          </button>
        </div>
      )}
    </article>
  )
}
