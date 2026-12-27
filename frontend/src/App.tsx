import { useCallback, useEffect, useState } from 'react'
import { Bell, Compass, LogOut, PlusCircle, Radar, ShieldCheck, Trophy, User as UserIcon } from 'lucide-react'
import type {
  AppNotification,
  Claim,
  CommunityStats,
  GlobalMatch,
  Item,
  ItemCreateResponse,
  LeaderboardEntry,
  PointEvent,
  ReportType,
  User,
} from './types'
import { api, getToken, openRadarWebSocket, setToken } from './lib/api'
import { CAMPUS_CENTER, initials } from './lib/constants'
import { FindlyLogo } from './components/Icons'
import { AuthModal } from './components/AuthModal'
import { NotificationsDrawer } from './components/NotificationsDrawer'
import { ItemDetailModal } from './components/ItemDetailModal'
import { ExplorePage } from './pages/ExplorePage'
import { ReportItemPage } from './pages/ReportItemPage'
import { RadarPage } from './pages/RadarPage'
import { ClaimsPage } from './pages/ClaimsPage'
import { LeaderboardPage } from './pages/LeaderboardPage'

type Page = 'explore' | 'radar' | 'report' | 'claims' | 'leaderboard'

export function App() {
  const [page, setPage] = useState<Page>('explore')
  const [reportInitialType, setReportInitialType] = useState<ReportType>('found')

  const [user, setUser] = useState<User | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [activeItem, setActiveItem] = useState<Item | null>(null)
  const [wsConnected, setWsConnected] = useState(false)
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null)

  const [items, setItems] = useState<Item[]>([])
  const [loadingItems, setLoadingItems] = useState(false)
  const [stats, setStats] = useState<CommunityStats | null>(null)
  const [globalMatches, setGlobalMatches] = useState<GlobalMatch[]>([])
  const [claims, setClaims] = useState<Claim[]>([])
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [pointHistory, setPointHistory] = useState<PointEvent[]>([])

  const [filters, setFilters] = useState<{
    report_type: 'all' | 'lost' | 'found'
    category: string
    status: string
    q: string
    priority_only: boolean
    radius_km: number
  }>({
    report_type: 'all',
    category: 'all',
    status: 'all',
    q: '',
    priority_only: false,
    radius_km: 2.5,
  })

  const unreadCount = notifications.filter((n) => !n.is_read).length

  const showToast = useCallback((title: string, message: string) => {
    setToast({ title, message })
    window.setTimeout(() => setToast(null), 4500)
  }, [])

  const fetchItems = useCallback(async () => {
    setLoadingItems(true)
    try {
      const data = await api.listItems({
        report_type: filters.report_type,
        category: filters.category,
        status: filters.status,
        q: filters.q,
        priority_only: filters.priority_only,
        lat: CAMPUS_CENTER[0],
        lng: CAMPUS_CENTER[1],
        radius_km: filters.radius_km,
      })
      setItems(data)
    } catch {
      // ignore transient network errors
    } finally {
      setLoadingItems(false)
    }
  }, [filters])

  const refreshGlobal = useCallback(async () => {
    const [st, matches, lb] = await Promise.allSettled([
      api.stats(),
      api.topMatches(),
      api.leaderboard(),
    ])
    if (st.status === 'fulfilled') setStats(st.value)
    if (matches.status === 'fulfilled') setGlobalMatches(matches.value)
    if (lb.status === 'fulfilled') setLeaderboard(lb.value)
  }, [])

  const refreshUserData = useCallback(async () => {
    if (!getToken()) return
    const [me, cl, notifs, pts] = await Promise.allSettled([
      api.me(),
      api.listClaims(),
      api.listNotifications(),
      api.myPoints(),
    ])
    if (me.status === 'fulfilled') setUser(me.value)
    else {
      setToken(null)
      setUser(null)
      return
    }
    if (cl.status === 'fulfilled') setClaims(cl.value)
    if (notifs.status === 'fulfilled') setNotifications(notifs.value)
    if (pts.status === 'fulfilled') setPointHistory(pts.value)
  }, [])

  // Initial load
  useEffect(() => {
    refreshGlobal()
    refreshUserData()
  }, [refreshGlobal, refreshUserData])

  // Debounced item search & filter reload
  useEffect(() => {
    const t = window.setTimeout(fetchItems, 160)
    return () => window.clearTimeout(t)
  }, [fetchItems])

  // Live Notification Radar WebSocket
  useEffect(() => {
    const token = getToken()
    if (!user || !token) {
      setWsConnected(false)
      return
    }
    const ws = openRadarWebSocket(
      token,
      (notif) => {
        setNotifications((prev) => [notif, ...prev.filter((n) => n.id !== notif.id)])
        showToast(notif.title, notif.message)
        refreshGlobal()
        fetchItems()
      },
      setWsConnected,
    )
    const ping = window.setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) ws.send('ping')
    }, 25000)

    return () => {
      window.clearInterval(ping)
      ws.close()
    }
  }, [user?.id, showToast, refreshGlobal, fetchItems])

  function handleAuthenticated(u: User) {
    setUser(u)
    refreshUserData()
    showToast(`Welcome back, ${u.name}!`, 'Notification Radar is now streaming live alerts.')
  }

  function handleSignOut() {
    setToken(null)
    setUser(null)
    setClaims([])
    setNotifications([])
    setPointHistory([])
    setWsConnected(false)
  }

  async function handleOpenItemById(id: number) {
    const existing = items.find((i) => i.id === id)
    if (existing) {
      setActiveItem(existing)
      return
    }
    try {
      const fetched = await api.getItem(id)
      setActiveItem(fetched)
    } catch {
      showToast('Item unavailable', 'This report may have been deleted.')
    }
  }

  async function handleMarkRead(id: number) {
    await api.markRead(id)
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
  }

  async function handleMarkAllRead() {
    await api.markAllRead()
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
  }

  function handleReportCreated(res: ItemCreateResponse) {
    fetchItems()
    refreshGlobal()
    refreshUserData()
    if (res.matches.length > 0) {
      showToast(
        `Radar found ${res.matches.length} potential match${res.matches.length > 1 ? 'es' : ''}!`,
        `Top match: ${Math.round(res.matches[0].overall_score * 100)}% confidence`,
      )
    }
  }

  const pendingIncomingClaims = claims.filter((c) => c.is_owner_view && c.status === 'pending').length

  const navItems: { id: Page; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'explore', label: 'Explore Map', icon: <Compass className="w-4 h-4" /> },
    { id: 'radar', label: 'Match Radar', icon: <Radar className="w-4 h-4" />, badge: globalMatches.length || undefined },
    { id: 'report', label: 'Report Item', icon: <PlusCircle className="w-4 h-4" /> },
    { id: 'claims', label: 'Claims', icon: <ShieldCheck className="w-4 h-4" />, badge: pendingIncomingClaims || undefined },
    { id: 'leaderboard', label: 'Heroes', icon: <Trophy className="w-4 h-4" /> },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-[500] bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setPage('explore')}
            className="flex items-center gap-2.5 shrink-0"
          >
            <FindlyLogo className="w-8 h-8" />
            <div className="text-left leading-none">
              <span className="font-display font-extrabold text-lg tracking-tight text-slate-900">FINDLY</span>
              <span className="hidden sm:block text-[10px] font-medium text-teal-700 tracking-wide">
                LOST. FOUND. CONNECTED.
              </span>
            </div>
          </button>

          {/* Desktop Nav Pills */}
          <nav className="hidden md:flex items-center gap-1 rounded-2xl bg-slate-100/90 p-1">
            {navItems.map((nav) => {
              const active = page === nav.id
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setPage(nav.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    active ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {nav.icon}
                  {nav.label}
                  {nav.badge ? (
                    <span className="ml-0.5 rounded-full bg-teal-700 text-white px-1.5 py-0.5 text-[9px] font-bold leading-none tabular-nums">
                      {nav.badge}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => (user ? setDrawerOpen(true) : setAuthOpen(true))}
              className="relative rounded-xl border border-slate-200 bg-white hover:bg-slate-50 p-2 text-slate-700 transition"
              aria-label="Notification Radar"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center px-1 tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2 pl-1">
                <button
                  type="button"
                  onClick={() => setPage('leaderboard')}
                  className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 transition"
                >
                  <span
                    className="w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center"
                    style={{ backgroundColor: user.avatar_color }}
                  >
                    {initials(user.name)}
                  </span>
                  <div className="text-left leading-tight">
                    <div className="text-xs font-bold text-slate-900 max-w-[110px] truncate">{user.name}</div>
                    <div className="text-[10px] font-semibold text-amber-700 tabular-nums">
                      {user.good_samaritan_score} pts
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-xl p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-3.5 py-2 text-xs font-semibold transition"
              >
                <UserIcon className="w-3.5 h-3.5" /> Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-24 md:pb-10">
        {page === 'explore' && (
          <ExplorePage
            items={items}
            stats={stats}
            loading={loadingItems}
            filters={filters}
            onChangeFilters={(next) => setFilters((prev) => ({ ...prev, ...next }))}
            onOpenDetail={setActiveItem}
            onStartReport={(t) => {
              setReportInitialType(t)
              setPage('report')
            }}
          />
        )}

        {page === 'report' && (
          <ReportItemPage
            user={user}
            initialType={reportInitialType}
            onRequireAuth={() => setAuthOpen(true)}
            onCreated={handleReportCreated}
            onOpenItem={setActiveItem}
            onBackToExplore={() => setPage('explore')}
          />
        )}

        {page === 'radar' && (
          <RadarPage
            user={user}
            matches={globalMatches}
            wsConnected={wsConnected}
            onOpenItem={setActiveItem}
            onUserUpdated={setUser}
            onRequireAuth={() => setAuthOpen(true)}
          />
        )}

        {page === 'claims' && (
          <ClaimsPage
            user={user}
            claims={claims}
            onRequireAuth={() => setAuthOpen(true)}
            onClaimsChanged={() => {
              refreshUserData()
              refreshGlobal()
              fetchItems()
            }}
          />
        )}

        {page === 'leaderboard' && (
          <LeaderboardPage entries={leaderboard} user={user} pointHistory={pointHistory} />
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-[500] bg-white/95 backdrop-blur border-t border-slate-200 px-2 py-1.5 grid grid-cols-5">
        {navItems.map((nav) => {
          const active = page === nav.id
          return (
            <button
              key={nav.id}
              type="button"
              onClick={() => setPage(nav.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl text-[10px] font-semibold ${
                active ? 'text-teal-700 bg-teal-50/70' : 'text-slate-500'
              }`}
            >
              {nav.icon}
              <span className="truncate max-w-full">{nav.label.split(' ')[0]}</span>
              {nav.badge ? (
                <span className="absolute top-0.5 right-2.5 w-4 h-4 rounded-full bg-teal-700 text-white text-[9px] font-bold flex items-center justify-center">
                  {nav.badge}
                </span>
              ) : null}
            </button>
          )
        })}
      </nav>

      {/* Footer */}
      <footer className="hidden md:block border-t border-slate-200/70 bg-white/60 py-5 text-center text-xs text-slate-500">
        <span className="font-display font-bold text-slate-700">FINDLY</span> — Lost. Found. Connected. · Smart campus Lost & Found with Notification Radar & Good Samaritan Rewards.
      </footer>

      {/* Live Radar Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-[1100] max-w-sm rounded-2xl bg-slate-900 text-white p-4 shadow-2xl border border-slate-700 flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-teal-600/30 text-teal-300 flex items-center justify-center shrink-0">
            <Radar className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold leading-snug">{toast.title}</p>
            <p className="mt-0.5 text-[11px] text-slate-300 leading-snug">{toast.message}</p>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <NotificationsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        notifications={notifications}
        wsConnected={wsConnected}
        onMarkRead={handleMarkRead}
        onMarkAllRead={handleMarkAllRead}
        onOpenItem={handleOpenItemById}
        onOpenClaims={() => setPage('claims')}
      />

      <ItemDetailModal
        item={activeItem}
        user={user}
        onClose={() => setActiveItem(null)}
        onRequireAuth={() => setAuthOpen(true)}
        onUpdated={() => {
          fetchItems()
          refreshGlobal()
          refreshUserData()
        }}
        onSelectOther={(other) => setActiveItem(other)}
      />
    </div>
  )
}

export default App
