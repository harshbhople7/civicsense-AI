import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import RequireRole from './auth/RequireRole'
import AppShell from './components/layout/AppShell'
import MarketingLayout from './components/layout/MarketingLayout'
import { LoadingRegion, Skeleton } from './components/ui/States'
import Landing from './pages/Landing'

const CitizenDashboard = lazy(() => import('./pages/CitizenDashboard'))
const ReportIssue = lazy(() => import('./pages/ReportIssue'))
const MyComplaints = lazy(() => import('./pages/MyComplaints'))
const ComplaintDetails = lazy(() => import('./pages/ComplaintDetails'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const NotFound = lazy(() => import('./pages/NotFound'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

const PageFallback = (
  <LoadingRegion label="Loading page">
    <Skeleton className="mb-4 h-9 w-64" />
    <Skeleton className="h-64 w-full" />
  </LoadingRegion>
)

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={PageFallback}>
        <Routes>
          <Route element={<MarketingLayout />}>
            <Route index element={<Landing />} />
          </Route>
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route element={<RequireRole role="citizen" />}>
            <Route path="app" element={<AppShell role="citizen" />}>
              <Route index element={<CitizenDashboard />} />
              <Route path="report" element={<ReportIssue />} />
              <Route path="complaints" element={<MyComplaints />} />
              <Route path="complaints/:id" element={<ComplaintDetails role="citizen" />} />
            </Route>
          </Route>
          <Route element={<RequireRole role="admin" />}>
            <Route path="admin" element={<AppShell role="admin" />}>
              <Route index element={<AdminDashboard />} />
              <Route path="complaints/:id" element={<ComplaintDetails role="admin" />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  )
}
