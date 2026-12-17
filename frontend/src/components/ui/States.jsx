import { CircleAlert, Inbox, RotateCw } from 'lucide-react'
import Button from './Button'
import Card from './Card'

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-white/6 ${className}`} aria-hidden="true" />
}

export function LoadingRegion({ label = 'Loading', children }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <Card className="flex flex-col items-center px-6 py-14 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/5 text-slate-400 ring-1 ring-white/10">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h3 className="text-lg font-semibold">{title}</h3>
      {message && <p className="mt-1.5 max-w-sm text-sm text-slate-400">{message}</p>}
      {action && <div className="mt-6">{action}</div>}
    </Card>
  )
}

export function ErrorState({ error, onRetry, title = 'We couldn’t load this' }) {
  return (
    <Card role="alert" className="flex flex-col items-center border-rose-400/20 bg-rose-950/20 px-6 py-12 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-rose-400/10 text-rose-300 ring-1 ring-rose-400/25">
        <CircleAlert className="size-6" aria-hidden="true" />
      </span>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-400">{error?.message || 'Something went wrong. Please try again.'}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={RotateCw} onClick={onRetry} className="mt-6">
          Try again
        </Button>
      )}
    </Card>
  )
}
