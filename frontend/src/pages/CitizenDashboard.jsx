import { Clock, CircleCheck, FilePlus2, FileText, MapPin, Radar } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import LazyIssueMap from '../components/map/LazyIssueMap'
import { PriorityBadge } from '../components/ui/Badges'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import StatCard from '../components/ui/StatCard'
import { EmptyState, ErrorState, LoadingRegion, Skeleton } from '../components/ui/States'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { CATEGORIES, DEFAULT_MAP_CENTER, STATUSES } from '../lib/constants'
import { greeting, timeAgo } from '../lib/format'
import { complaintsService } from '../services/complaintsService'

function RecentActivity({ complaints }) {
  const events = complaints
    .flatMap((c) => c.history.map((h) => ({ ...h, complaintId: c.id, title: c.title })))
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 5)
  if (!events.length) return <EmptyState title="No activity yet" message="Updates on your complaints will appear here." />
  return (
    <ol className="space-y-1">
      {events.map((e, i) => {
        const s = STATUSES[e.status]
        return (
          <li key={`${e.complaintId}-${e.at}-${i}`}>
            <Link to={`/app/complaints/${e.complaintId}`} className="flex gap-3.5 rounded-xl p-3 transition hover:bg-white/5">
              <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ring-1 ring-inset ${s.badge}`}>
                <s.icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{e.title}</p>
                <p className="line-clamp-1 text-sm text-slate-400">{e.note}</p>
                <p className="mt-0.5 text-xs text-slate-500">{e.by} · {timeAgo(e.at)}</p>
              </div>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

export default function CitizenDashboard() {
  usePageTitle('Dashboard')
  const { user } = useAuth()
  const mine = useAsync(() => complaintsService.list({ mine: true }), [])
  const nearby = useAsync(() => complaintsService.nearby(DEFAULT_MAP_CENTER), [])

  const list = mine.data || []
  const count = (status) => list.filter((c) => c.status === status).length
  const firstName = user?.name?.split(' ')[0]

  return (
    <>
      <section className="relative mb-8 overflow-hidden rounded-3xl border border-emerald-400/15 bg-gradient-to-br from-emerald-500/12 via-ink-850 to-ink-850 p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-emerald-400/15 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">{greeting()}{firstName ? `, ${firstName}` : ''}</h1>
            <p className="mt-2 max-w-md text-slate-300">Here is what is happening with your reports and the issues around you.</p>
          </div>
          <Button as={Link} to="/app/report" size="lg" icon={FilePlus2}>Submit a new complaint</Button>
        </div>
      </section>

      {mine.error ? (
        <ErrorState error={mine.error} onRetry={mine.reload} title="Your reports didn’t load" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard icon={FileText} label="Total submitted" value={list.length} loading={mine.loading} hint="All time" tone="sky" />
          <StatCard icon={Clock} label="Pending" value={count('pending')} loading={mine.loading} hint="Waiting for review" tone="amber" />
          <StatCard icon={CircleCheck} label="Resolved" value={count('resolved')} loading={mine.loading} hint="Fixed by the authorities" tone="emerald" />
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <Card className="min-w-0 p-5">
          <h2 className="mb-3 px-1 font-sans text-lg font-semibold text-white">Recent activity</h2>
          {mine.error ? (
            <p className="px-1 text-sm text-slate-400">Activity is unavailable right now.</p>
          ) : mine.loading ? (
            <LoadingRegion label="Loading activity">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="mb-3 h-14" />)}</LoadingRegion>
          ) : (
            <RecentActivity complaints={list} />
          )}
        </Card>

        <Card className="min-w-0 p-5">
          <div className="mb-4 flex items-center justify-between px-1">
            <h2 className="font-sans text-lg font-semibold text-white">Nearby reported issues</h2>
            <Radar className="size-5 text-emerald-300" aria-hidden="true" />
          </div>
          {nearby.error ? (
            <ErrorState error={nearby.error} onRetry={nearby.reload} title="Nearby issues didn’t load" />
          ) : nearby.loading ? (
            <LoadingRegion label="Loading nearby issues"><Skeleton className="h-64" /></LoadingRegion>
          ) : nearby.data.length === 0 ? (
            <EmptyState icon={MapPin} title="All quiet nearby" message="No open issues have been reported around you." />
          ) : (
            <>
              <LazyIssueMap complaints={nearby.data} detailsBase="/app/complaints" zoom={12} className="h-64" />
              <ul className="mt-4 divide-y divide-white/6">
                {nearby.data.slice(0, 4).map((c) => {
                  const Icon = CATEGORIES[c.category].icon
                  return (
                    <li key={c.id}>
                      <Link to={`/app/complaints/${c.id}`} className="flex items-center gap-3 rounded-lg px-1 py-3 transition hover:bg-white/5">
                        <Icon className={`size-5 shrink-0 ${CATEGORIES[c.category].iconText}`} aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-white">{c.title}</p>
                          <p className="truncate text-xs text-slate-500">{c.location.address}</p>
                        </div>
                        <span className="shrink-0 text-xs tabular-nums text-slate-400">{c.distanceKm.toFixed(1)} km</span>
                        <PriorityBadge score={c.priorityScore} showScore={false} />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </Card>
      </div>
    </>
  )
}
