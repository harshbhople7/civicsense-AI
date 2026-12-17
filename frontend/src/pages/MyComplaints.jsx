import { ClipboardList, FilePlus2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ComplaintCard from '../components/complaints/ComplaintCard'
import Button from '../components/ui/Button'
import PageHeader from '../components/ui/PageHeader'
import { EmptyState, ErrorState, LoadingRegion, Skeleton } from '../components/ui/States'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { STATUS_LIST } from '../lib/constants'
import { complaintsService } from '../services/complaintsService'

export default function MyComplaints() {
  usePageTitle('My complaints')
  const { data, error, loading, reload } = useAsync(() => complaintsService.list({ mine: true }), [])
  const [filter, setFilter] = useState('all')

  const counts = (data || []).reduce((acc, c) => ({ ...acc, [c.status]: (acc[c.status] || 0) + 1 }), {})
  const visible = (data || []).filter((c) => filter === 'all' || c.status === filter)
  const tabs = [{ id: 'all', label: 'All', count: data?.length ?? 0 }, ...STATUS_LIST.map((s) => ({ id: s.id, label: s.label, count: counts[s.id] || 0 }))]

  return (
    <>
      <PageHeader
        title="My complaints"
        subtitle="Every issue you have reported, and where it stands."
        actions={<Button as={Link} to="/app/report" icon={FilePlus2}>New complaint</Button>}
      />

      {error ? (
        <ErrorState error={error} onRetry={reload} title="Your complaints didn’t load" />
      ) : loading ? (
        <LoadingRegion label="Loading your complaints">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-80" />)}</div>
        </LoadingRegion>
      ) : data.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="You haven’t reported anything yet"
          message="Spotted a pothole, a pile of garbage or a dead streetlight? Report it and track the fix here."
          action={<Button as={Link} to="/app/report" icon={FilePlus2}>Report an issue</Button>}
        />
      ) : (
        <>
          <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={filter === t.id}
                onClick={() => setFilter(t.id)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  filter === t.id ? 'bg-emerald-400 text-ink-950' : 'bg-white/5 text-slate-300 ring-1 ring-inset ring-white/10 hover:bg-white/10'
                }`}
              >
                {t.label} <span className="ml-1 tabular-nums opacity-70">{t.count}</span>
              </button>
            ))}
          </div>
          {visible.length === 0 ? (
            <EmptyState title="Nothing here" message="No complaints match this status yet." />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((c) => <ComplaintCard key={c.id} complaint={c} to={`/app/complaints/${c.id}`} />)}
            </div>
          )}
        </>
      )}
    </>
  )
}
