import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { LoadingRegion, Skeleton } from '../components/ui/States'
import { USE_SAMPLE_DATA } from '../services/dataSource'
import { homeFor, useAuth } from './authContext'

/**
 * Route guard. Signed out -> /login (remembering where you were going).
 * Wrong role -> your own home. The server enforces the same rules; this just keeps the UI honest.
 * In sample-data mode there are no accounts, so everything is open for UI development.
 */
export default function RequireRole({ role }) {
  const { user, ready } = useAuth()
  const location = useLocation()

  if (USE_SAMPLE_DATA) return <Outlet />
  if (!ready) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <LoadingRegion label="Checking your session"><Skeleton className="h-48 w-full" /></LoadingRegion>
      </div>
    )
  }
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  if (user.role !== role) return <Navigate to={homeFor(user)} replace />
  return <Outlet />
}
