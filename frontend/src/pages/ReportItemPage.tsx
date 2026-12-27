import { useRef, useState } from 'react'
import { AlertTriangle, Award, CheckCircle2, Loader2, Lock, MapPin, Upload, Zap } from 'lucide-react'
import type { Item, ItemCreateResponse, ReportType, User } from '../types'
import { CAMPUS_CENTER, CAMPUS_LANDMARKS, CATEGORIES, COLORS } from '../lib/constants'
import { api } from '../lib/api'
import { InteractiveMap } from '../components/InteractiveMap'
import { MatchScoreBreakdown } from '../components/MatchScoreBar'

interface ReportItemPageProps {
  user: User | null
  initialType: ReportType
  onRequireAuth: () => void
  onCreated: (res: ItemCreateResponse) => void
  onOpenItem: (item: Item) => void
  onBackToExplore: () => void
}

function nowLocalInput(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function ReportItemPage({
  user,
  initialType,
  onRequireAuth,
  onCreated,
  onOpenItem,
  onBackToExplore,
}: ReportItemPageProps) {
  const [reportType, setReportType] = useState<ReportType>(initialType)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<string>('Electronics')
  const [color, setColor] = useState<string>('Black')
  const [brand, setBrand] = useState('')
  const [description, setDescription] = useState('')
  const [locationName, setLocationName] = useState('Central Library')
  const [coords, setCoords] = useState<[number, number]>(CAMPUS_CENTER)
  const [eventTime, setEventTime] = useState(nowLocalInput())
  const [imageUrl, setImageUrl] = useState('')
  const [secretPrompt, setSecretPrompt] = useState('')
  const [secretAnswer, setSecretAnswer] = useState('')
  const [isPriority, setIsPriority] = useState(false)
  const [contactHint, setContactHint] = useState('')

  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ItemCreateResponse | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!user) {
      onRequireAuth()
      return
    }
    setUploading(true)
    setError('')
    try {
      const { image_url } = await api.uploadImage(file)
      setImageUrl(image_url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) {
      onRequireAuth()
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const res = await api.createItem({
        report_type: reportType,
        title,
        category,
        color,
        brand,
        description,
        location_name: locationName,
        latitude: coords[0],
        longitude: coords[1],
        event_time: new Date(eventTime).toISOString(),
        image_url: imageUrl,
        secret_detail_prompt: secretPrompt,
        secret_detail_answer: secretAnswer,
        is_priority: isPriority,
        contact_hint: contactHint,
      })
      setResult(res)
      onCreated(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish report')
    } finally {
      setSubmitting(false)
    }
  }

  if (result) {
    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="rounded-3xl bg-white border border-emerald-200 p-6 sm:p-8 shadow-sm text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            {result.item.report_type === 'found' ? 'Found Report Published!' : 'Lost Report Logged!'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            FINDLY stored your pin at <span className="font-semibold text-slate-800">{result.item.location_name}</span> and scanned existing reports with the Smart Matching Engine.
          </p>

          <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3.5 py-1 text-xs font-bold text-amber-800">
              <Award className="w-4 h-4" /> +{result.points_awarded} Good Samaritan points
            </span>
            {result.new_badges.map((badge) => (
              <span key={badge} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-3.5 py-1 text-xs font-bold text-indigo-800">
                Unlocked: {badge}
              </span>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onBackToExplore}
              className="rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-5 py-2.5 text-sm font-semibold transition"
            >
              View on Explore Map
            </button>
            <button
              type="button"
              onClick={() => {
                setResult(null)
                setTitle('')
                setDescription('')
                setBrand('')
                setImageUrl('')
                setSecretPrompt('')
                setSecretAnswer('')
              }}
              className="rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 px-5 py-2.5 text-sm font-semibold transition"
            >
              Submit Another Report
            </button>
          </div>
        </div>

        {/* Instant Matching Engine Results */}
        <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-5 h-5 text-teal-700" />
            <h3 className="font-display text-lg font-bold text-slate-900">
              Instant Smart Match Scan ({result.matches.length} found)
            </h3>
          </div>

          {result.matches.length === 0 ? (
            <p className="text-sm text-slate-500">
              No close matches yet — Notification Radar is actively watching and will alert you immediately when a matching report arrives.
            </p>
          ) : (
            <div className="space-y-4">
              {result.matches.map((m) => (
                <div key={m.id} className="rounded-2xl border border-teal-200/80 bg-teal-50/30 p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-700 text-white px-2.5 py-0.5 text-[11px] font-bold">
                        {Math.round(m.overall_score * 100)}% Match
                      </span>
                      <h4 className="mt-1.5 font-semibold text-slate-900">{m.counterpart.title}</h4>
                      <p className="text-xs text-slate-500">
                        {m.counterpart.location_name} · {(m.distance_km * 1000).toFixed(0)} m away
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenItem(m.counterpart)}
                      className="rounded-xl bg-white border border-teal-300 text-teal-800 hover:bg-teal-50 px-3.5 py-1.5 text-xs font-semibold"
                    >
                      Inspect & Verify →
                    </button>
                  </div>
                  <MatchScoreBreakdown breakdown={m.breakdown} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">Report a Lost or Found Item</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Structured attributes power FINDLY's Smart Matching Engine and pin-point Notification Radar.
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-200/80 p-1">
          <button
            type="button"
            onClick={() => setReportType('lost')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              reportType === 'lost' ? 'bg-orange-600 text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            Lost Item (+5 pts)
          </button>
          <button
            type="button"
            onClick={() => setReportType('found')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              reportType === 'found' ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            Found Item (+25 pts)
          </button>
        </div>
      </div>

      {!user && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center justify-between gap-3">
          <p className="text-xs font-medium text-amber-900">
            Sign in to submit reports, trigger Notification Radar alerts, and earn Good Samaritan points.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="shrink-0 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-1.5 text-xs font-semibold"
          >
            Sign In
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Structured Attributes */}
        <div className="lg:col-span-7 space-y-5">
          <section className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="font-display font-bold text-sm uppercase tracking-wider text-slate-500">
              1. Item Details
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Short title *</label>
              <input
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  reportType === 'lost'
                    ? 'e.g. Black Sony Wireless Earbuds Case'
                    : 'e.g. Found Silver Casio Calculator'
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-teal-600 focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Brand / Manufacturer</label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Apple, Fossil, Hydro Flask"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">Primary color * ({color})</label>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setColor(c.name)}
                    title={c.name}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      color === c.name
                        ? 'border-teal-700 bg-teal-50 text-teal-900 ring-1 ring-teal-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-slate-300"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description *</label>
              <textarea
                required
                minLength={6}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include distinctive marks, case type, dents, or context to help our matching engine score accurately."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date & Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pickup / Handoff hint</label>
                <input
                  type="text"
                  value={contactHint}
                  onChange={(e) => setContactHint(e.target.value)}
                  placeholder="e.g. Library Front Desk after 4 PM"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Image Upload */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Item photo (optional)</label>
              <div className="flex items-center gap-3">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 transition"
                >
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {uploading ? 'Uploading...' : 'Upload photo'}
                </button>
                {imageUrl && (
                  <div className="flex items-center gap-2">
                    <img src={imageUrl} alt="Preview" className="w-12 h-12 rounded-xl object-cover border border-slate-200" />
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="text-xs font-medium text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Secure Ownership Verification */}
          <section className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-3.5">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-600" />
              <h2 className="font-display font-bold text-sm uppercase tracking-wider text-slate-500">
                2. Hidden Ownership Verification
              </h2>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Protect against fraudulent claims by asking a detail only the real owner would know. Your expected answer is stored privately and never shown publicly.
            </p>
            <input
              type="text"
              value={secretPrompt}
              onChange={(e) => setSecretPrompt(e.target.value)}
              placeholder="Verification question (e.g. What sticker is inside the case lid?)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-600 focus:outline-none"
            />
            <input
              type="text"
              value={secretAnswer}
              onChange={(e) => setSecretAnswer(e.target.value)}
              placeholder="Private expected answer (only used to score incoming claims)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-600 focus:outline-none"
            />

            <label className="pt-2 flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isPriority}
                onChange={(e) => setIsPriority(e.target.checked)}
                className="mt-0.5 rounded accent-rose-600"
              />
              <span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700">
                  <AlertTriangle className="w-3.5 h-3.5" /> Mark as Priority Alert
                </span>
                <span className="block text-[11px] text-slate-500">
                  For urgent items like IDs, passports, wallets, keys, or medical gear (+20 bonus pts for found items).
                </span>
              </span>
            </label>
          </section>
        </div>

        {/* Right: Pin-picker Map */}
        <div className="lg:col-span-5 space-y-4">
          <section className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3.5 lg:sticky lg:top-20">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-teal-700" />
              <h2 className="font-display font-bold text-sm uppercase tracking-wider text-slate-500">
                3. Pin Location
              </h2>
            </div>

            <input
              type="text"
              required
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="Building / landmark name"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:bg-white focus:border-teal-600 focus:outline-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {CAMPUS_LANDMARKS.map((lm) => (
                <button
                  key={lm.name}
                  type="button"
                  onClick={() => {
                    setLocationName(lm.name)
                    setCoords([lm.lat, lm.lng])
                  }}
                  className="rounded-full border border-slate-200 bg-slate-50 hover:border-teal-500 hover:bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition"
                >
                  {lm.name}
                </button>
              ))}
            </div>

            <InteractiveMap
              pickerMode
              pickedLocation={coords}
              onPickLocation={(lat, lng) => setCoords([lat, lng])}
              center={coords}
              heightClass="h-[320px]"
            />

            <div className="text-[11px] font-mono text-slate-500 text-center tabular-nums">
              {coords[0].toFixed(5)}° N, {coords[1].toFixed(5)}° E
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white shadow-sm transition disabled:opacity-60 ${
                reportType === 'lost' ? 'bg-orange-600 hover:bg-orange-700' : 'bg-teal-700 hover:bg-teal-800'
              }`}
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {reportType === 'lost' ? 'Publish Lost Report & Scan Radar' : 'Publish Found Report & Scan Radar'}
            </button>
          </section>
        </div>
      </form>
    </div>
  )
}
