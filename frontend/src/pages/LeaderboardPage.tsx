import { Award, Crown, Sparkles, Trophy } from 'lucide-react'
import type { LeaderboardEntry, PointEvent, User } from '../types'
import { initials, timeAgo } from '../lib/constants'
import { BadgeIcon } from '../components/Icons'

interface LeaderboardPageProps {
  entries: LeaderboardEntry[]
  user: User | null
  pointHistory: PointEvent[]
}

export function LeaderboardPage({ entries, user, pointHistory }: LeaderboardPageProps) {
  const top3 = entries.slice(0, 3)

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-amber-50 via-white to-teal-50 border border-amber-200/70 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 text-amber-900 px-3 py-1 text-[11px] font-bold mb-2.5">
              <Trophy className="w-3.5 h-3.5" /> Good Samaritan Score
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              Community Heroes Leaderboard
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Earn +25 pts for reporting found items, +20 priority bonus for urgent belongings, and +100 pts every time an item makes its way home.
            </p>
          </div>
          {user && (
            <div className="rounded-2xl bg-white border border-amber-200 px-5 py-3.5 shadow-2xs text-center shrink-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Your Score</div>
              <div className="font-display text-3xl font-extrabold text-amber-600 tabular-nums">
                {user.good_samaritan_score}
              </div>
              <div className="text-xs font-semibold text-teal-700">{user.rank_title}</div>
            </div>
          )}
        </div>

        {/* Top 3 Podium */}
        {top3.length > 0 && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {top3.map((entry) => {
              const medal =
                entry.rank === 1
                  ? 'border-amber-300 bg-amber-50/70'
                  : entry.rank === 2
                    ? 'border-slate-300 bg-slate-50'
                    : 'border-orange-200 bg-orange-50/50'
              return (
                <div key={entry.user.id} className={`rounded-2xl border p-4 text-center ${medal}`}>
                  <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white shadow-2xs mb-2">
                    {entry.rank === 1 ? (
                      <Crown className="w-4 h-4 text-amber-500" />
                    ) : (
                      <span className="font-display font-bold text-xs text-slate-700">#{entry.rank}</span>
                    )}
                  </div>
                  <div
                    className="mx-auto w-12 h-12 rounded-full text-white font-display font-bold flex items-center justify-center shadow-sm mb-2"
                    style={{ backgroundColor: entry.user.avatar_color }}
                  >
                    {initials(entry.user.name)}
                  </div>
                  <h3 className="font-display font-bold text-sm text-slate-900">{entry.user.name}</h3>
                  <p className="text-[11px] text-slate-500">{entry.user.campus_zone}</p>
                  <div className="mt-2 font-display text-xl font-extrabold text-slate-900 tabular-nums">
                    {entry.user.good_samaritan_score} <span className="text-xs font-semibold text-slate-500">pts</span>
                  </div>
                  <p className="text-[11px] font-medium text-teal-700">
                    {entry.user.items_returned} returned · {entry.total_badges} badges
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Full Standings Table */}
        <section className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/90 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="font-display font-bold text-base text-slate-900">Campus Rankings</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {entries.map((entry) => {
              const isMe = user?.id === entry.user.id
              return (
                <div
                  key={entry.user.id}
                  className={`px-5 py-3.5 flex items-center justify-between gap-3 ${isMe ? 'bg-teal-50/50' : ''}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-center font-display font-bold text-sm text-slate-400 tabular-nums">
                      {entry.rank}
                    </span>
                    <div
                      className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: entry.user.avatar_color }}
                    >
                      {initials(entry.user.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {entry.user.name} {isMe && <span className="text-teal-700 text-xs">(You)</span>}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {entry.user.rank_title} · {entry.user.items_found_reported} found · {entry.user.items_returned} returned
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display font-extrabold text-sm text-slate-900 tabular-nums">
                      {entry.user.good_samaritan_score} pts
                    </div>
                    <div className="text-[10.5px] font-medium text-emerald-700 tabular-nums">
                      +{entry.points_this_month} this mo
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Badges & Personal Point Ledger */}
        <div className="lg:col-span-5 space-y-5">
          {user && (
            <>
              <section className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3.5">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-600" />
                  <h2 className="font-display font-bold text-sm text-slate-900">Your Badges</h2>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {user.badges.map((b) => (
                    <div
                      key={b.code}
                      className={`rounded-2xl border p-3 transition ${
                        b.earned
                          ? 'border-teal-200 bg-teal-50/50 text-teal-900'
                          : 'border-slate-100 bg-slate-50 text-slate-400 opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <BadgeIcon icon={b.icon} className={`w-4 h-4 ${b.earned ? 'text-teal-700' : 'text-slate-400'}`} />
                        <span className="text-xs font-bold leading-tight">{b.name}</span>
                      </div>
                      <p className="text-[10.5px] leading-snug">{b.description}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-teal-700" />
                  <h2 className="font-display font-bold text-sm text-slate-900">Recent Points Activity</h2>
                </div>
                {pointHistory.length === 0 ? (
                  <p className="text-xs text-slate-500">Report a found item to earn your first Good Samaritan points!</p>
                ) : (
                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {pointHistory.map((ev) => (
                      <div key={ev.id} className="flex items-start justify-between gap-2 text-xs">
                        <div>
                          <p className="font-medium text-slate-800">{ev.reason}</p>
                          <p className="text-[11px] text-slate-400">{timeAgo(ev.created_at)}</p>
                        </div>
                        <span className="shrink-0 font-bold text-emerald-700 tabular-nums">+{ev.points}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
