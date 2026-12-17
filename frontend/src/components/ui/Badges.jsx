import { CATEGORIES, getPriorityLevel, STATUSES } from '../../lib/constants'

const base = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset whitespace-nowrap'

export function StatusBadge({ status }) {
  const s = STATUSES[status]
  if (!s) return null
  const Icon = s.icon
  return (
    <span className={`${base} ${s.badge}`}>
      <Icon className="size-3.5" aria-hidden="true" />
      {s.label}
    </span>
  )
}

export function PriorityBadge({ score, showScore = true }) {
  const level = getPriorityLevel(score)
  return (
    <span className={`${base} ${level.badge}`}>
      <span className={`size-1.5 rounded-full ${level.bar}`} aria-hidden="true" />
      {level.label}
      {showScore && <span className="tabular-nums opacity-80">{score}</span>}
    </span>
  )
}

export function CategoryChip({ category }) {
  const c = CATEGORIES[category]
  if (!c) return null
  const Icon = c.icon
  return (
    <span className={`${base} bg-white/5 text-slate-200 ring-white/10`}>
      <Icon className={`size-3.5 ${c.iconText}`} aria-hidden="true" />
      {c.label}
    </span>
  )
}
