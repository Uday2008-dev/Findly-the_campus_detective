import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock, Loader2, Lock, MapPin, ShieldCheck, Trash2, X, Zap } from 'lucide-react'
import type { Item, ItemMatch, User } from '../types'
import { colorHex, formatDistance, timeAgo } from '../lib/constants'
import { api } from '../lib/api'
import { CategoryIcon, categoryGradient } from './Icons'
import { StatusPill } from './ItemCard'
import { InteractiveMap } from './InteractiveMap'
import { MatchScoreBreakdown } from './MatchScoreBar'

interface ItemDetailModalProps {
  item: Item | null
  user: User | null
  onClose: () => void
  onRequireAuth: () => void
  onUpdated: () => void
  onSelectOther: (item: Item) => void
}

export function ItemDetailModal({
  item,
  user,
  onClose,
  onRequireAuth,
  onUpdated,
  onSelectOther,
}: ItemDetailModalProps) {
  const [matches, setMatches] = useState<ItemMatch[]>([])
  const [loadingMatches, setLoadingMatches] = useState(false)
  const [tab, setTab] = useState<'details' | 'matches' | 'claim'>('details')

  // Claim form state
  const [answer, setAnswer] = useState('')
  const [proofNote, setProofNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [claimMsg, setClaimMsg] = useState('')
  const [claimErr, setClaimErr] = useState('')

  useEffect(() => {
    if (!item) return
    setTab('details')
    setAnswer('')
    setProofNote('')
    setClaimMsg('')
    setClaimErr('')
    setLoadingMatches(true)
    api
      .itemMatches(item.id)
      .then(setMatches)
      .catch(() => setMatches([]))
      .finally(() => setLoadingMatches(false))
  }, [item?.id])

  if (!item) return null
  const isOwner = user?.id === item.user_id

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault()
    if (!user) {
      onRequireAuth()
      return
    }
    setSubmitting(true)
    setClaimErr('')
    setClaimMsg('')
    try {
      await api.submitClaim({ item_id: item!.id, verification_answer: answer, proof_note: proofNote })
      setClaimMsg('Ownership claim submitted! The reporter has been notified to verify your details.')
      setAnswer('')
      setProofNote('')
      onUpdated()
    } catch (err) {
      setClaimErr(err instanceof Error ? err.message : 'Could not submit claim')
    } finally {
      setSubmitting(false)
    }
  }

  async function markRecovered() {
    if (!item) return
    await api.updateItem(item.id, { status: 'Recovered' })
    onUpdated()
    onClose()
  }

  async function handleDelete() {
    if (!item || !window.confirm('Delete this report permanently?')) return
    await api.deleteItem(item.id)
    onUpdated()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[980] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-5">
      <div className="relative w-full max-w-3xl max-h-[92vh] rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-1.5 mb-1">
              <StatusPill status={item.status} reportType={item.report_type} />
              {item.is_priority && item.status !== 'Recovered' && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200 px-2 py-0.5 text-[10px] font-semibold">
                  <AlertTriangle className="w-2.5 h-2.5" /> Priority
                </span>
              )}
              <span className="text-xs text-slate-400">{item.category}</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 leading-snug">{item.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-nav Tabs */}
        <div className="px-5 sm:px-6 border-b border-slate-100 flex items-center gap-5 text-xs font-semibold">
          <button
            onClick={() => setTab('details')}
            className={`py-3 border-b-2 transition ${
              tab === 'details' ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Details & Location
          </button>
          <button
            onClick={() => setTab('matches')}
            className={`py-3 border-b-2 inline-flex items-center gap-1.5 transition ${
              tab === 'matches' ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Zap className="w-3.5 h-3.5" /> Smart Matches ({matches.length})
          </button>
          {!isOwner && item.status !== 'Recovered' && (
            <button
              onClick={() => setTab('claim')}
              className={`py-3 border-b-2 inline-flex items-center gap-1.5 transition ${
                tab === 'claim' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Claim & Verify
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {tab === 'details' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
                <div className="sm:col-span-5">
                  {item.image_url ? (
                    <img src={item.image_url} alt={item.title} className="w-full h-52 rounded-2xl object-cover border border-slate-200" />
                  ) : (
                    <div
                      className={`w-full h-52 rounded-2xl bg-gradient-to-br ${categoryGradient(item.category, item.report_type)} border border-black/5 flex flex-col items-center justify-center gap-2`}
                    >
                      <CategoryIcon category={item.category} className="w-12 h-12" />
                      <span className="text-xs font-semibold opacity-80">{item.category}</span>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-7 flex flex-col justify-between space-y-4">
                  <p className="text-sm text-slate-700 leading-relaxed">{item.description}</p>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Primary Color</span>
                      <span className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-slate-800">
                        <span className="w-3 h-3 rounded-full border border-slate-300" style={{ backgroundColor: colorHex(item.color) }} />
                        {item.color}
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Brand</span>
                      <span className="mt-0.5 block font-semibold text-slate-800">{item.brand || 'Not specified'}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Reported</span>
                      <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-slate-800">
                        <Clock className="w-3.5 h-3.5 text-slate-400" /> {timeAgo(item.event_time)}
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Verification</span>
                      <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-indigo-700">
                        <Lock className="w-3.5 h-3.5" /> {item.has_secret_verification ? 'Protected' : 'Standard'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                    <MapPin className="w-3.5 h-3.5 text-teal-700" /> {item.location_name}
                  </span>
                  {item.contact_hint && <span className="text-slate-500">{item.contact_hint}</span>}
                </div>
                <InteractiveMap
                  items={[item]}
                  center={[item.latitude, item.longitude]}
                  zoom={16}
                  heightClass="h-[220px]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center"
                    style={{ backgroundColor: item.reporter.avatar_color }}
                  >
                    {item.reporter.name.slice(0, 1)}
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">{item.reporter.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {item.reporter.rank_title} · {item.reporter.good_samaritan_score} Good Samaritan pts
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isOwner ? (
                    <>
                      {item.status !== 'Recovered' && (
                        <button
                          onClick={markRecovered}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Mark Recovered
                        </button>
                      )}
                      <button
                        onClick={handleDelete}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 px-3 py-2 text-xs font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </>
                  ) : (
                    item.status !== 'Recovered' && (
                      <button
                        onClick={() => setTab('claim')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 text-xs font-bold"
                      >
                        <ShieldCheck className="w-4 h-4" /> {item.report_type === 'found' ? 'Claim Ownership' : 'I Found This Item'}
                      </button>
                    )
                  )}
                </div>
              </div>
            </>
          )}

          {tab === 'matches' && (
            <div className="space-y-3.5">
              {loadingMatches ? (
                <div className="py-10 text-center text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                </div>
              ) : matches.length === 0 ? (
                <div className="py-10 text-center">
                  <Zap className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">No automated matches above threshold yet</p>
                  <p className="text-xs text-slate-500 mt-1">Notification Radar keeps scanning every new report posted nearby.</p>
                </div>
              ) : (
                matches.map((m) => (
                  <div key={m.id} className="rounded-2xl border border-teal-200/80 bg-teal-50/30 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-teal-700 text-white px-2.5 py-0.5 text-[11px] font-bold">
                            {Math.round(m.overall_score * 100)}% Match
                          </span>
                          <span className="text-xs text-slate-500">{formatDistance(m.distance_km)} away</span>
                        </div>
                        <h4 className="mt-1.5 font-semibold text-slate-900">{m.counterpart.title}</h4>
                        <p className="text-xs text-slate-500">{m.counterpart.location_name}</p>
                      </div>
                      <button
                        onClick={() => onSelectOther(m.counterpart)}
                        className="rounded-xl bg-white border border-teal-300 text-teal-800 hover:bg-teal-50 px-3 py-1.5 text-xs font-semibold"
                      >
                        Open →
                      </button>
                    </div>
                    <MatchScoreBreakdown breakdown={m.breakdown} />
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'claim' && (
            <form onSubmit={handleClaim} className="space-y-4">
              <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200 p-4 space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-800">
                  <Lock className="w-3.5 h-3.5" /> Ownership Verification Challenge
                </div>
                <p className="text-sm font-medium text-indigo-950">
                  {item.secret_detail_prompt ||
                    'Share a unique identifying detail, mark, engraving, or contents that only the rightful owner would know.'}
                </p>
              </div>

              {claimErr && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {claimErr}
                </div>
              )}
              {claimMsg && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  {claimMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Your verification answer *</label>
                <textarea
                  required
                  minLength={2}
                  rows={3}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Describe the hidden detail precisely..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Extra proof note (optional)</label>
                <input
                  type="text"
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                  placeholder="e.g. I can show the purchase invoice or paired phone at pickup."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 text-sm font-bold transition disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Submit Secure Claim
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
