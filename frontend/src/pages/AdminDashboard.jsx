import { ArrowUpRight, CircleCheck, ClipboardList, Clock, Flame, Search, SearchX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CategoryChart, StatusChart, TrendChart } from '../components/charts/AnalyticsCharts'
import LazyIssueMap from '../components/map/LazyIssueMap'
import { CategoryChip, PriorityBadge, StatusBadge } from '../components/ui/Badges'
import Card from '../components/ui/Card'
import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import { EmptyState, ErrorState, LoadingRegion, Skeleton } from '../components/ui/States'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { getPriorityLevel, PRIORITY_LEVELS, STATUS_LIST } from '../lib/constants'
import { formatDate } from '../lib/format'
import { analyticsService, complaintsService } from '../services/complaintsService'

function ChartCard({ title, subtitle, state, children, className = '' }) {
  return (
    <Card className={`p-5 ${className}`}>
      <h2 className="font-sans text-base font-semibold text-white">{title}</h2>
      {subtitle && <p className="mb-4 text-sm text-slate-500">{subtitle}</p>}
      {state.error ? (
        <ErrorState error={state.error} onRetry={state.reload} title="Chart unavailable" />
      ) : state.loading ? (
        <LoadingRegion label={`Loading ${title}`}><Skeleton className="h-56" /></LoadingRegion>
      ) : (
        children(state.data)
      )}
    </Card>
  )
}

function PriorityBar({ score }) {
  const level = getPriorityLevel(score)
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${level.bar}`} style={{ width: `${score}%` }} /></div>
      <span className="w-6 text-sm tabular-nums text-slate-200">{score}</span>
    </div>
  )
}

export default function AdminDashboard() {
  usePageTitle('Authority dashboard')
  const overview = useAsync(() => analyticsService.overview(), [])
  const list = useAsync(() => complaintsService.list(), [])
  const [priority, setPriority] = useState('all')
  const [status, setStatus] = useState('all')
  const [query, setQuery] = useState('')

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (list.data || [])
      .filter((c) => priority === 'all' || getPriorityLevel(c.priorityScore).id === priority)
      .filter((c) => status === 'all' || c.status === status)
      .filter((c) => !q || `${c.id} ${c.title} ${c.location.address}`.toLowerCase().includes(q))
      .sort((a, b) => b.priorityScore - a.priorityScore)
  }, [list.data, priority, status, query])

  const t = overview.data?.totals
  const countByLevel = (id) => (list.data || []).filter((c) => getPriorityLevel(c.priorityScore).id === id).length
  const filters = [{ id: 'all', label: 'All', count: list.data?.length ?? 0 }, ...Object.values(PRIORITY_LEVELS).map((l) => ({ id: l.id, label: l.label, count: countByLevel(l.id) }))]

  return (
    <>
      <PageHeader title="Authority dashboard" subtitle="Every complaint, ranked by AI-calculated priority." />

      {overview.error ? (
        <ErrorState error={overview.error} onRetry={overview.reload} title="Summary figures didn’t load" />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={ClipboardList} label="Total complaints" value={t?.total} loading={overview.loading} tone="sky" />
          <StatCard icon={Clock} label="Pending" value={t?.pending} loading={overview.loading} tone="amber" hint="Not yet assigned" />
          <StatCard icon={Flame} label="High priority" value={t?.highPriority} loading={overview.loading} tone="rose" hint="Open and scoring 70+" />
          <StatCard icon={CircleCheck} label="Resolved" value={t?.resolved} loading={overview.loading} tone="emerald" />
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <ChartCard title="Reports over time" subtitle="Reported and resolved per week" state={overview} className="lg:col-span-2">
          {(d) => <TrendChart data={d.trend} />}
        </ChartCard>
        <ChartCard title="Status breakdown" subtitle="Where every complaint stands" state={overview}>
          {(d) => <StatusChart data={d.byStatus} />}
        </ChartCard>

        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-sans text-base font-semibold text-white">Map overview</h2>
            <ul className="flex gap-4 text-xs text-slate-400" aria-label="Map legend">
              {Object.values(PRIORITY_LEVELS).map((l) => (
                <li key={l.id} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: l.hex }} aria-hidden="true" />{l.label} priority</li>
              ))}
            </ul>
          </div>
          {list.error ? (
            <ErrorState error={list.error} onRetry={list.reload} title="Map unavailable" />
          ) : list.loading ? (
            <LoadingRegion label="Loading map"><Skeleton className="h-80" /></LoadingRegion>
          ) : (
            <LazyIssueMap complaints={list.data} detailsBase="/admin/complaints" zoom={11} className="h-80" />
          )}
        </Card>
        <ChartCard title="By category" subtitle="Which problems come up most" state={overview}>
          {(d) => <CategoryChart data={d.byCategory} />}
        </ChartCard>
      </div>

      {/* Complaint table */}
      <section className="mt-8" aria-labelledby="complaints-heading">
        <div className="mb-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <h2 id="complaints-heading" className="font-sans text-xl font-semibold text-white">All complaints</h2>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by priority">
              {filters.map((f) => (
                <button
                  key={f.id} type="button" aria-pressed={priority === f.id} onClick={() => setPriority(f.id)}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${priority === f.id ? 'bg-emerald-400 text-ink-950' : 'bg-white/5 text-slate-300 ring-1 ring-inset ring-white/10 hover:bg-white/10'}`}
                >
                  {f.label} <span className="ml-0.5 tabular-nums opacity-70">{f.count}</span>
                </button>
              ))}
            </div>
            <div>
              <label htmlFor="status-filter" className="sr-only">Filter by status</label>
              <select id="status-filter" value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 w-full rounded-xl border border-white/10 bg-ink-850 px-3 text-sm text-slate-200 focus:border-emerald-400/60 focus:outline-none sm:w-40">
                <option value="all">All statuses</option>
                {STATUS_LIST.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <div className="relative">
              <label htmlFor="search" className="sr-only">Search complaints</label>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input id="search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search ID, title, area" className="h-10 w-full rounded-xl border border-white/10 bg-ink-850 pl-9 pr-3 text-sm text-slate-200 placeholder:text-slate-600 focus:border-emerald-400/60 focus:outline-none sm:w-56" />
            </div>
          </div>
        </div>

        {list.error ? (
          <ErrorState error={list.error} onRetry={list.reload} title="Complaints didn’t load" />
        ) : list.loading ? (
          <LoadingRegion label="Loading complaints">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="mb-2 h-14" />)}</LoadingRegion>
        ) : list.data.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No complaints yet" message="New reports from citizens will show up here as they arrive." />
        ) : rows.length === 0 ? (
          <EmptyState icon={SearchX} title="No complaints match these filters" message="Try a different priority, status or search term." />
        ) : (
          <>
            <Card className="hidden overflow-hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[56rem] text-left text-sm">
                  <caption className="sr-only">Complaints sorted by priority, highest first</caption>
                  <thead className="border-b border-white/8 text-xs text-slate-500">
                    <tr>
                      {['Complaint', 'Category', 'Location', 'Priority', 'Status', 'Dupes', 'Submitted', ''].map((h) => (
                        <th key={h || 'action'} scope="col" className="px-4 py-3.5 font-medium">{h || <span className="sr-only">Actions</span>}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {rows.map((c) => (
                      <tr key={c.id} className="transition hover:bg-white/3">
                        <td className="max-w-[16rem] px-4 py-3.5">
                          <Link to={`/admin/complaints/${c.id}`} className="font-medium text-white hover:text-emerald-300">{c.title}</Link>
                          <p className="text-xs text-slate-500">{c.id}</p>
                        </td>
                        <td className="px-4 py-3.5"><CategoryChip category={c.category} /></td>
                        <td className="max-w-[12rem] truncate px-4 py-3.5 text-slate-400">{c.location.address}</td>
                        <td className="px-4 py-3.5"><PriorityBar score={c.priorityScore} /></td>
                        <td className="px-4 py-3.5"><StatusBadge status={c.status} /></td>
                        <td className="px-4 py-3.5 tabular-nums text-slate-400">{c.duplicateOf ? <span title="Merged into the earlier report of this problem">of {c.duplicateOf}</span> : c.duplicateCount}</td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-400">{formatDate(c.submittedAt)}</td>
                        <td className="px-4 py-3.5 text-right">
                          <Link to={`/admin/complaints/${c.id}`} className="inline-flex items-center gap-1 text-emerald-300 hover:underline" aria-label={`Review ${c.id}`}>Review <ArrowUpRight className="size-3.5" aria-hidden="true" /></Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <ul className="space-y-3 md:hidden">
              {rows.map((c) => (
                <li key={c.id}>
                  <Link to={`/admin/complaints/${c.id}`} className="block rounded-2xl border border-white/8 bg-ink-850/80 p-4 transition active:bg-ink-800">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium text-white">{c.title}</p>
                      <PriorityBadge score={c.priorityScore} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{c.id} · {c.location.address}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2"><CategoryChip category={c.category} /><StatusBadge status={c.status} /></div>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-slate-500" aria-live="polite">Showing {rows.length} of {list.data.length} complaints</p>
          </>
        )}
      </section>
    </>
  )
}
