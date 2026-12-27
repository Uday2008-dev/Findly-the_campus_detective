import { useState } from 'react'
import { Award, CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react'
import type { Claim, User } from '../types'
import { timeAgo } from '../lib/constants'
import { api } from '../lib/api'

interface ClaimsPageProps {
  user: User | null
  claims: Claim[]
  onRequireAuth: () => void
  onClaimsChanged: () => void
}

function claimBadge(status: Claim['status']) {
  switch (status) {
    case 'approved':
      return 'bg-indigo-50 text-indigo-700 ring-indigo-200'
    case 'recovered':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    case 'rejected':
      return 'bg-rose-50 text-rose-700 ring-rose-200'
    default:
      return 'bg-amber-50 text-amber-800 ring-amber-200'
  }
}

export function ClaimsPage({ user, claims, onRequireAuth, onClaimsChanged }: ClaimsPageProps) {
  const [busyId, setBusyId] = useState<number | null>(null)
  const [tab, setTab] = useState<'incoming' | 'outgoing'>('incoming')

  if (!user) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl bg-white border border-slate-200 p-10 text-center shadow-xs">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <h2 className="font-display text-xl font-bold text-slate-900">Ownership Verification Hub</h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Sign in to review incoming ownership claims on your reports or track claims you have submitted.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-6 py-2.5 text-sm font-semibold transition"
        >
          Sign In
        </button>
      </div>
    )
  }

  const incoming = claims.filter((c) => c.is_owner_view)
  const outgoing = claims.filter((c) => !c.is_owner_view)
  const visible = tab === 'incoming' ? incoming : outgoing

  async function act(claimId: number, status: 'approved' | 'rejected' | 'recovered') {
    setBusyId(claimId)
    try {
      await api.reviewClaim(claimId, { status })
      onClaimsChanged()
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">Claims & Verification</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Hidden item details help verify real ownership before handoff. Marking an item recovered awards +100 Good Samaritan points.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/80 p-1">
          <button
            type="button"
            onClick={() => setTab('incoming')}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
              tab === 'incoming' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Incoming ({incoming.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('outgoing')}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
              tab === 'outgoing' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            My Claims ({outgoing.length})
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center">
          <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">
            {tab === 'incoming' ? 'No incoming ownership claims yet' : 'You have not submitted any claims yet'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {tab === 'incoming'
              ? 'When someone answers your hidden verification prompt, their claim appears here.'
              : 'Open any found report on the Explore Map and click "Claim & Verify Ownership".'}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visible.map((c) => {
            const hintPct = Math.round((c.match_hint || 0) * 100)
            return (
              <article key={c.id} className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center flex-wrap gap-2">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ring-1 ring-inset ${claimBadge(c.status)}`}>
                        {c.status}
                      </span>
                      {c.is_owner_view && c.match_hint > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            hintPct >= 65
                              ? 'bg-emerald-50 text-emerald-700'
                              : hintPct >= 35
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" /> Auto-check: {hintPct}% secret match
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400">{timeAgo(c.created_at)}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-bold text-slate-900">{c.item_title}</h3>
                    <p className="text-xs text-slate-500">
                      {c.is_owner_view ? `Claimant: ${c.claimant.name} (${c.claimant.campus_zone})` : `Location: ${c.item_location_name}`}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 space-y-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-500 uppercase tracking-wide text-[10px]">
                      Submitted Verification Answer
                    </span>
                    <p className="mt-0.5 text-sm font-medium text-slate-800">{c.verification_answer}</p>
                  </div>
                  {c.proof_note && (
                    <div>
                      <span className="font-semibold text-slate-500 uppercase tracking-wide text-[10px]">Additional Proof</span>
                      <p className="mt-0.5 text-slate-700">{c.proof_note}</p>
                    </div>
                  )}
                </div>

                {c.is_owner_view && c.status === 'pending' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => act(c.id, 'approved')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 text-xs font-semibold transition"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Approve Claim
                    </button>
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => act(c.id, 'rejected')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-4 py-2 text-xs font-semibold transition"
                    >
                      <XCircle className="w-4 h-4" /> Decline
                    </button>
                  </div>
                )}

                {c.status === 'approved' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200 px-4 py-3">
                    <span className="text-xs font-medium text-emerald-900">
                      Handoff verified! Confirm once the item has physically been returned.
                    </span>
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => act(c.id, 'recovered')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold transition"
                    >
                      <Award className="w-4 h-4" /> Mark Recovered (+100 pts)
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
