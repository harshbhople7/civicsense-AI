import { useState } from 'react'
import { CATEGORIES } from '../../lib/constants'

/**
 * Shows the citizen's photo when there is one; otherwise an illustrated placeholder
 * framed like a camera viewfinder (used for sample records that have no real photo).
 */
export default function IssueImage({ complaint, className = '', iconSize = 'size-12' }) {
  const category = CATEGORIES[complaint.category]
  const [failed, setFailed] = useState(false)
  if (complaint.photoUrl && !failed) {
    return <img src={complaint.photoUrl} alt={`Photo of ${category.label.toLowerCase()} report ${complaint.id}`} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />
  }
  const Icon = category.icon
  return (
    <div
      role="img"
      aria-label={`Illustration for a ${category.label.toLowerCase()} report`}
      className={`relative isolate overflow-hidden bg-ink-800 ${className}`}
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${category.art}`} />
      <div
        className="absolute inset-0 opacity-[0.15]"
        style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '28px 28px' }}
      />
      <div className="absolute inset-4 hidden sm:block">
        <span className="absolute left-0 top-0 size-4 border-l-2 border-t-2 border-white/40" />
        <span className="absolute right-0 top-0 size-4 border-r-2 border-t-2 border-white/40" />
        <span className="absolute bottom-0 left-0 size-4 border-b-2 border-l-2 border-white/40" />
        <span className="absolute bottom-0 right-0 size-4 border-b-2 border-r-2 border-white/40" />
      </div>
      <div className="relative grid h-full w-full place-items-center">
        <Icon className={`${iconSize} ${category.iconText} drop-shadow-[0_0_24px_currentColor]`} strokeWidth={1.5} aria-hidden="true" />
      </div>
    </div>
  )
}
