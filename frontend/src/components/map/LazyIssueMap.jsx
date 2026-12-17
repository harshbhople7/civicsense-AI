import { lazy, Suspense } from 'react'
import { Skeleton } from '../ui/States'

const IssueMap = lazy(() => import('./IssueMap'))

/** Leaflet is loaded on demand so pages without a map stay light. */
export default function LazyIssueMap({ className = 'h-80', ...props }) {
  return (
    <Suspense fallback={<Skeleton className={`${className} rounded-2xl`} />}>
      <IssueMap className={className} {...props} />
    </Suspense>
  )
}
