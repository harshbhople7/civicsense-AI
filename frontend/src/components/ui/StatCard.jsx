import { useCountUp } from '../../hooks/useCountUp'
import { formatNumber } from '../../lib/format'
import Card from './Card'
import { Skeleton } from './States'

export function CountUp({ value, suffix = '', className = '' }) {
  const [ref, current] = useCountUp(value)
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formatNumber(current)}{suffix}
    </span>
  )
}

const TONES = {
  neutral: 'bg-white/5 text-slate-300 ring-white/10',
  amber: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
  rose: 'bg-rose-400/10 text-rose-300 ring-rose-400/25',
  emerald: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
  sky: 'bg-sky-400/10 text-sky-300 ring-sky-400/25',
}

export default function StatCard({ icon: Icon, label, value, hint, tone = 'neutral', loading = false }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{label}</p>
        <span className={`grid size-9 place-items-center rounded-xl ring-1 ring-inset ${TONES[tone]}`}>
          <Icon className="size-4.5" aria-hidden="true" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-4 h-9 w-20" />
      ) : (
        <p className="mt-3 font-display text-4xl font-semibold text-white">
          <CountUp value={value ?? 0} />
        </p>
      )}
      {hint && !loading && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
  )
}
