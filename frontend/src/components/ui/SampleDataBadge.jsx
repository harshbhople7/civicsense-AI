import { FlaskConical } from 'lucide-react'
import { USE_SAMPLE_DATA } from '../../services/dataSource'

/** Visible whenever the UI is running on built-in sample data instead of the real API. */
export default function SampleDataBadge({ className = '' }) {
  if (!USE_SAMPLE_DATA) return null
  return (
    <span
      title="Showing built-in sample data. Set VITE_USE_SAMPLE_DATA=false to use the real API."
      className={`inline-flex items-center gap-1.5 rounded-full bg-violet-400/10 px-2.5 py-1 text-xs font-medium text-violet-300 ring-1 ring-inset ring-violet-400/25 ${className}`}
    >
      <FlaskConical className="size-3.5" aria-hidden="true" />
      Sample data
    </span>
  )
}
