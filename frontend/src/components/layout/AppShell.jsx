import { ClipboardList, FilePlus2, LayoutDashboard, LogOut, ShieldCheck, UserRound } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/authContext'
import { USE_SAMPLE_DATA } from '../../services/dataSource'
import Logo from '../ui/Logo'
import SampleDataBadge from '../ui/SampleDataBadge'

const NAV = {
  citizen: [
    { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/app/report', label: 'Report issue', icon: FilePlus2 },
    { to: '/app/complaints', label: 'My complaints', icon: ClipboardList },
  ],
  admin: [{ to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true }],
}

const linkClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
    isActive ? 'bg-emerald-400/10 text-emerald-300 ring-1 ring-inset ring-emerald-400/20' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
  }`

/** Demo-only toggle between the two views. With real accounts, your role decides what you see. */
function RoleSwitch({ role }) {
  const item = (to, label, Icon, active) => (
    <NavLink
      to={to}
      aria-current={active ? 'true' : undefined}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
        active ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-200'
      }`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {label}
    </NavLink>
  )
  return (
    <div className="flex rounded-xl bg-ink-950 p-1 ring-1 ring-white/8" role="group" aria-label="Switch view">
      {item('/app', 'Citizen', UserRound, role === 'citizen')}
      {item('/admin', 'Authority', ShieldCheck, role === 'admin')}
    </div>
  )
}

function AccountBlock({ user, onSignOut }) {
  return (
    <div className="rounded-xl bg-white/4 p-3 ring-1 ring-inset ring-white/8">
      <p className="truncate text-sm font-medium text-white">{user.name}</p>
      <p className="truncate text-xs text-slate-500">{user.email}</p>
      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2 py-0.5 text-xs font-medium text-emerald-300 ring-1 ring-inset ring-emerald-400/20">
        {user.role === 'admin' ? <ShieldCheck className="size-3" aria-hidden="true" /> : <UserRound className="size-3" aria-hidden="true" />}
        {user.role === 'admin' ? 'Authority' : 'Citizen'}
      </p>
      <button type="button" onClick={onSignOut} className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-400 transition hover:bg-white/5 hover:text-white">
        <LogOut className="size-4" aria-hidden="true" /> Sign out
      </button>
    </div>
  )
}

export default function AppShell({ role }) {
  const items = NAV[role]
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const signOut = async () => {
    await logout()
    navigate('/', { replace: true })
  }

  return (
    <div className="min-h-screen bg-ink-950 lg:grid lg:grid-cols-[17rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-400 focus:px-4 focus:py-2 focus:text-ink-950">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-white/8 bg-ink-900/60 p-5 lg:flex">
        <Logo />
        {USE_SAMPLE_DATA && <div className="mt-8"><RoleSwitch role={role} /></div>}
        <nav aria-label="Main" className={`${USE_SAMPLE_DATA ? 'mt-6' : 'mt-10'} space-y-1.5`}>
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={linkClass}>
              <Icon className="size-4.5" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          {USE_SAMPLE_DATA ? <SampleDataBadge /> : user && <AccountBlock user={user} onSignOut={signOut} />}
          <NavLink to="/" className="block text-sm text-slate-500 transition hover:text-slate-200">Back to website</NavLink>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/8 bg-ink-950/85 px-4 py-3 backdrop-blur lg:hidden">
          <Logo />
          {USE_SAMPLE_DATA ? (
            <div className="w-44"><RoleSwitch role={role} /></div>
          ) : (
            <button type="button" onClick={signOut} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-300 ring-1 ring-inset ring-white/10 hover:bg-white/5">
              <LogOut className="size-4" aria-hidden="true" /> Sign out
            </button>
          )}
        </header>

        <main id="main" className="mx-auto max-w-6xl px-4 pb-28 pt-8 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
          <div className="mb-4 lg:hidden"><SampleDataBadge /></div>
          <Outlet />
        </main>

        {/* Mobile bottom tabs (citizen only; admin has a single view) */}
        {role === 'citizen' && (
          <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-white/8 bg-ink-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
            {items.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex flex-col items-center gap-1 py-3 text-xs font-medium ${isActive ? 'text-emerald-300' : 'text-slate-500'}`}>
                <Icon className="size-5" aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
    </div>
  )
}
