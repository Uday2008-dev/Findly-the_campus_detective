import { useEffect } from 'react'
import { AlertTriangle, Award, Bell, CheckCheck, Radar, ShieldCheck, X, Zap } from 'lucide-react'
import type { AppNotification } from '../types'
import { formatDistance, timeAgo } from '../lib/constants'

interface NotificationsDrawerProps {
  open: boolean
  onClose: () => void
  notifications: AppNotification[]
  wsConnected: boolean
  onMarkRead: (id: number) => void
  onMarkAllRead: () => void
  onOpenItem: (itemId: number) => void
  onOpenClaims: () => void
}

function notifIcon(kind: AppNotification['kind']) {
  switch (kind) {
    case 'match_alert':
      return <Zap className="w-4 h-4 text-teal-700" />
    case 'priority_alert':
      return <AlertTriangle className="w-4 h-4 text-rose-600" />
    case 'claim_update':
      return <ShieldCheck className="w-4 h-4 text-indigo-600" />
    case 'reward':
      return <Award className="w-4 h-4 text-amber-600" />
    default:
      return <Bell className="w-4 h-4 text-slate-600" />
  }
}

export function NotificationsDrawer({
  open,
  onClose,
  notifications,
  wsConnected,
  onMarkRead,
  onMarkAllRead,
  onOpenItem,
  onOpenClaims,
}: NotificationsDrawerProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const unread = notifications.filter((n) => !n.is_read).length

  return (
    <div className="fixed inset-0 z-[950] flex justify-end bg-slate-900/35 backdrop-blur-[2px]">
      <div className="flex-1" onClick={onClose} />
      <aside className="relative w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Radar className="w-5 h-5 text-teal-700" />
              <h2 className="font-display font-bold text-base text-slate-900">Notification Radar</h2>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
              <span className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
              {wsConnected ? 'Live WebSocket stream connected' : 'Polling fallback active'}
              {unread > 0 && <span className="text-teal-700 font-semibold">· {unread} unread</span>}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {unread > 0 && (
              <button
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-teal-700 hover:bg-teal-50"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Read all
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {notifications.length === 0 ? (
            <div className="p-10 text-center">
              <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                <Radar className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-700">Radar is quiet right now</p>
              <p className="mt-1 text-xs text-slate-500">
                We will alert you here the moment a potential match or priority report appears nearby.
              </p>
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (!n.is_read) onMarkRead(n.id)
                  if (n.kind === 'claim_update') {
                    onClose()
                    onOpenClaims()
                  } else if (n.item_id) {
                    onClose()
                    onOpenItem(n.item_id)
                  }
                }}
                className={`w-full text-left px-5 py-3.5 hover:bg-slate-50 transition flex gap-3 ${
                  n.is_read ? 'opacity-80' : 'bg-teal-50/40'
                }`}
              >
                <div className="mt-0.5 w-9 h-9 shrink-0 rounded-xl bg-white border border-slate-200 flex items-center justify-center shadow-2xs">
                  {notifIcon(n.kind)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-xs leading-snug ${n.is_read ? 'font-medium text-slate-800' : 'font-bold text-slate-900'}`}>
                      {n.title}
                    </p>
                    {!n.is_read && <span className="mt-1 w-2 h-2 shrink-0 rounded-full bg-teal-600" />}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{n.message}</p>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                    <span>{timeAgo(n.created_at)}</span>
                    {n.score !== null && n.score !== undefined && (
                      <span className="font-semibold text-teal-700">{Math.round(n.score * 100)}% match</span>
                    )}
                    {n.distance_km !== null && n.distance_km !== undefined && (
                      <span>· {formatDistance(n.distance_km)} away</span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </aside>
    </div>
  )
}
