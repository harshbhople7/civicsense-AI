import { CalendarDays, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CATEGORIES } from '../../lib/constants'
import { formatDate } from '../../lib/format'
import { CategoryChip, StatusBadge } from '../ui/Badges'
import IssueImage from '../ui/IssueImage'

export default function ComplaintCard({ complaint: c, to }) {
  return (
    <Link
      to={to}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-ink-850/80 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-400/30"
    >
      <div className="relative">
        <IssueImage complaint={c} className="h-40 w-full" />
        <div className="absolute left-3 top-3"><StatusBadge status={c.status} /></div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <CategoryChip category={c.category} />
          <span className="text-xs text-slate-500">{c.id}</span>
        </div>
        <h3 className="mt-3 font-sans text-base font-semibold leading-snug text-white group-hover:text-emerald-300">{c.title}</h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-slate-400">{c.description}</p>
        <div className="mt-auto space-y-1.5 pt-4 text-xs text-slate-500">
          <p className="flex items-center gap-1.5"><MapPin className="size-3.5 shrink-0" aria-hidden="true" /> <span className="truncate">{c.location.address}</span></p>
          <p className="flex items-center gap-1.5"><CalendarDays className="size-3.5 shrink-0" aria-hidden="true" /> Submitted {formatDate(c.submittedAt)}</p>
        </div>
      </div>
      <span className="sr-only">{CATEGORIES[c.category].label} complaint</span>
    </Link>
  )
}
