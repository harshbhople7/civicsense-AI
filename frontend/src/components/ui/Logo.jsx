import { MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Logo({ to = '/', className = '' }) {
  return (
    <Link to={to} className={`inline-flex items-center gap-2.5 ${className}`} aria-label="CivicSense AI home">
      <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-300 to-emerald-500 text-ink-950 shadow-[0_6px_20px_-6px_rgba(52,211,153,0.7)]">
        <MapPin className="size-5" strokeWidth={2.6} aria-hidden="true" />
      </span>
      <span className="font-display text-lg font-semibold tracking-tight text-white">
        CivicSense<span className="ml-1 text-emerald-400">AI</span>
      </span>
    </Link>
  )
}
