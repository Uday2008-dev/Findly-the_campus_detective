import type { MatchBreakdown } from '../types'

const METRICS: { key: keyof MatchBreakdown; label: string; weight: string }[] = [
  { key: 'category', label: 'Category', weight: '22%' },
  { key: 'description', label: 'Description', weight: '20%' },
  { key: 'location', label: 'Proximity', weight: '17%' },
  { key: 'color', label: 'Color', weight: '16%' },
  { key: 'brand', label: 'Brand', weight: '15%' },
  { key: 'time', label: 'Time', weight: '10%' },
]

export function MatchScoreBreakdown({ breakdown }: { breakdown: MatchBreakdown }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5">
      {METRICS.map((m) => {
        const pct = Math.round((breakdown[m.key] || 0) * 100)
        const barColor = pct >= 80 ? 'bg-teal-600' : pct >= 50 ? 'bg-amber-500' : 'bg-slate-300'
        return (
          <div key={m.key}>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-slate-600">
                {m.label} <span className="text-slate-400">({m.weight})</span>
              </span>
              <span className="font-semibold text-slate-800 tabular-nums">{pct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
