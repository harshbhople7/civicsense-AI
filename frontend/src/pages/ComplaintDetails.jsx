import { ArrowLeft, CircleCheck, Copy, Lock, MapPin, Save, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import LazyIssueMap from '../components/map/LazyIssueMap'
import { PriorityBadge, StatusBadge } from '../components/ui/Badges'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import IssueImage from '../components/ui/IssueImage'
import { ErrorState, LoadingRegion, Skeleton } from '../components/ui/States'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { CATEGORIES, getPriorityLevel, STATUS_LIST, STATUSES } from '../lib/constants'
import { formatDate, formatDateTime } from '../lib/format'
import { complaintsService } from '../services/complaintsService'

const FACTORS = [
  ['severity', 'Category severity'],
  ['traffic', 'Traffic exposure'],
  ['duplicates', 'Duplicate reports'],
  ['age', 'Time open'],
]

function Meter({ value, className = 'bg-emerald-400' }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-white/10" role="presentation">
      <div className={`h-full rounded-full ${className}`} style={{ width: `${Math.round(value)}%` }} />
    </div>
  )
}

function StatusControls({ complaint, onUpdated }) {
  const [status, setStatus] = useState(complaint.status)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null)

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setFeedback(null)
    try {
      const updated = await complaintsService.updateStatus(complaint.id, { status, note })
      onUpdated(updated)
      setNote('')
      setFeedback({ ok: true, text: `Status updated to ${STATUSES[status].label.toLowerCase()}.` })
    } catch (err) {
      setFeedback({ ok: false, text: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="p-5">
      <h2 className="font-sans text-base font-semibold text-white">Update status</h2>
      <form onSubmit={save} className="mt-4 space-y-4">
        <fieldset>
          <legend className="sr-only">New status</legend>
          <div className="grid grid-cols-3 gap-2">
            {STATUS_LIST.map((s) => (
              <label key={s.id} className="relative cursor-pointer">
                <input type="radio" name="status" value={s.id} checked={status === s.id} onChange={() => setStatus(s.id)} className="peer sr-only" />
                <span className="flex flex-col items-center gap-1.5 rounded-xl border border-white/10 bg-white/3 px-2 py-3 text-center text-xs font-medium text-slate-300 transition peer-checked:border-emerald-400/60 peer-checked:bg-emerald-400/10 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-emerald-400">
                  <s.icon className="size-4" aria-hidden="true" />{s.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="note" className="mb-1.5 block text-sm font-medium text-slate-200">Note for the citizen <span className="font-normal text-slate-500">(optional)</span></label>
          <textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: crew scheduled for tomorrow morning." className="w-full resize-y rounded-xl border border-white/10 bg-ink-950/60 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400/30" />
        </div>
        <Button type="submit" icon={Save} loading={saving} disabled={status === complaint.status} className="w-full">Save update</Button>
        <p aria-live="polite" className={`min-h-5 text-sm ${feedback?.ok === false ? 'text-rose-300' : 'text-emerald-300'}`}>{feedback?.text}</p>
      </form>
    </Card>
  )
}

export default function ComplaintDetails({ role }) {
  const { id } = useParams()
  const location = useLocation()
  const isAdmin = role === 'admin'
  const { data, error, loading, reload } = useAsync(() => complaintsService.get(id), [id])
  const [override, setOverride] = useState(null)
  const complaint = override?.id === data?.id ? override : data
  usePageTitle(complaint ? complaint.id : 'Complaint')
  const backTo = isAdmin ? '/admin' : '/app/complaints'

  const back = (
    <Link to={backTo} className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white">
      <ArrowLeft className="size-4" aria-hidden="true" /> {isAdmin ? 'Back to dashboard' : 'Back to my complaints'}
    </Link>
  )

  if (error) {
    return (
      <>
        {back}
        <ErrorState error={error} onRetry={error.status === 404 ? undefined : reload} title={error.status === 404 ? 'Complaint not found' : 'This complaint didn’t load'} />
      </>
    )
  }
  if (loading || !complaint) {
    return (
      <>
        {back}
        <LoadingRegion label="Loading complaint">
          <Skeleton className="mb-3 h-9 w-2/3" />
          <Skeleton className="mb-6 h-5 w-40" />
          <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>
        </LoadingRegion>
      </>
    )
  }

  const c = complaint
  const cat = CATEGORIES[c.detectedCategory || c.category]
  const analysed = c.aiConfidence != null // the image model has not run yet when this is null
  const level = getPriorityLevel(c.priorityScore)
  const history = [...c.history].reverse()

  return (
    <>
      {back}
      {location.state?.justSubmitted && (
        <div role="status" className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-emerald-100">
          <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-300" aria-hidden="true" />
          <p><span className="font-semibold">Complaint submitted.</span> Your reference is {c.id}. We’ll update the status here as the authorities act on it.</p>
        </div>
      )}

      {c.duplicateOf && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-sky-400/25 bg-sky-400/10 p-4 text-sky-100">
          <Copy className="mt-0.5 size-5 shrink-0 text-sky-300" aria-hidden="true" />
          <p>
            This report was merged into{' '}
            <Link to={`${isAdmin ? '/admin' : '/app'}/complaints/${c.duplicateOf}`} className="font-semibold underline underline-offset-2">{c.duplicateOf}</Link>
            , the earliest report of the same problem nearby.
          </p>
        </div>
      )}

      <header className="mb-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300 ring-1 ring-inset ring-white/10">{c.id}</span>
          <StatusBadge status={c.status} />
          <PriorityBadge score={c.priorityScore} />
        </div>
        <h1 className="mt-3 max-w-3xl text-2xl font-semibold sm:text-3xl">{c.title}</h1>
        <p className="mt-2 text-sm text-slate-500">Submitted {formatDate(c.submittedAt)} · {c.location.address}</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <IssueImage complaint={c} className="h-72 w-full sm:h-96" iconSize="size-20" />
            <div className="p-5 sm:p-6">
              <h2 className="font-sans text-base font-semibold text-white">Description</h2>
              <p className="mt-2 leading-relaxed text-slate-300">{c.description}</p>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-2">
              <Sparkles className="size-5 text-emerald-300" aria-hidden="true" />
              <h2 className="font-sans text-base font-semibold text-white">Analysis and priority</h2>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <p className="text-sm text-slate-500">{analysed ? 'Detected issue category' : 'Issue category'}</p>
                <div className="mt-2 flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-white/5 ring-1 ring-white/10"><cat.icon className={`size-5 ${cat.iconText}`} aria-hidden="true" /></span>
                  <div className="flex-1">
                    <p className="font-semibold text-white">{cat.label}</p>
                    <p className="text-xs tabular-nums text-slate-400">{analysed ? `${Math.round(c.aiConfidence * 100)}% confidence` : 'Chosen by the citizen. AI photo check pending.'}</p>
                  </div>
                </div>
                {analysed && <div className="mt-3"><Meter value={c.aiConfidence * 100} /></div>}
              </div>
              <div>
                <p className="text-sm text-slate-500">Priority score</p>
                <p className="mt-1 font-display text-4xl font-semibold text-white">{c.priorityScore}<span className="ml-1 text-lg text-slate-500">/ 100</span></p>
                <div className="mt-2"><Meter value={c.priorityScore} className={level.bar} /></div>
              </div>
            </div>

            <dl className="mt-6 grid gap-x-8 gap-y-4 border-t border-white/8 pt-6 sm:grid-cols-2">
              {FACTORS.filter(([key]) => key in c.priorityFactors).map(([key, label]) => (
                <div key={key}>
                  <div className="mb-1.5 flex justify-between text-sm"><dt className="text-slate-400">{label}</dt><dd className="tabular-nums text-slate-200">{c.priorityFactors[key]}</dd></div>
                  <Meter value={c.priorityFactors[key]} className="bg-slate-300/70" />
                </div>
              ))}
            </dl>

            <div className="mt-6 flex items-start gap-3 rounded-xl bg-white/4 p-4 ring-1 ring-inset ring-white/8">
              <Copy className="mt-0.5 size-5 shrink-0 text-sky-300" aria-hidden="true" />
              <div>
                <p className="font-semibold text-white">{c.duplicateCount} duplicate {c.duplicateCount === 1 ? 'report' : 'reports'}</p>
                <p className="text-sm text-slate-400">{c.duplicateCount > 0 ? 'Other residents reported the same problem. Their reports were merged here and raised its priority.' : 'No similar reports were found nearby.'}</p>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-start gap-2">
              <MapPin className="mt-0.5 size-5 text-emerald-300" aria-hidden="true" />
              <div>
                <h2 className="font-sans text-base font-semibold text-white">Location</h2>
                <p className="text-sm text-slate-400">{c.location.address}</p>
                <p className="text-xs tabular-nums text-slate-500">{c.location.lat.toFixed(5)}, {c.location.lng.toFixed(5)}</p>
              </div>
            </div>
            <LazyIssueMap complaints={[c]} center={c.location} zoom={15} className="h-64" />
          </Card>
        </div>

        <div className="space-y-6">
          {isAdmin ? (
            <StatusControls key={c.id} complaint={c} onUpdated={setOverride} />
          ) : (
            <Card className="flex gap-3 p-5 text-sm text-slate-400">
              <Lock className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
              Only the authorities can change the status. You’ll see every update in the history below.
            </Card>
          )}

          <Card className="p-5">
            <h2 className="mb-5 font-sans text-base font-semibold text-white">Status history</h2>
            <ol className="relative space-y-6 before:absolute before:bottom-2 before:left-[0.95rem] before:top-2 before:w-px before:bg-white/10">
              {history.map((h, i) => {
                const s = STATUSES[h.status]
                return (
                  <li key={`${h.at}-${i}`} className="relative flex gap-3.5">
                    <span className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full ring-1 ring-inset ${i === 0 ? s.badge : 'bg-ink-850 text-slate-500 ring-white/15'}`}>
                      <s.icon className="size-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm font-medium text-white">{s.label}{i === 0 && <span className="ml-2 text-xs font-normal text-slate-500">Current</span>}</p>
                      <p className="mt-0.5 text-sm text-slate-400">{h.note}</p>
                      <p className="mt-1 text-xs text-slate-500">{h.by} · {formatDateTime(h.at)}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </Card>
        </div>
      </div>
    </>
  )
}
