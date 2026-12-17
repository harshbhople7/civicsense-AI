import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { homeFor, useAuth } from '../../auth/authContext'
import { USE_SAMPLE_DATA } from '../../services/dataSource'
import Button from '../ui/Button'
import Logo from '../ui/Logo'

const LINKS = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#categories', label: 'Issue types' },
  { href: '#impact', label: 'Impact' },
]

const YEAR = new Date().getFullYear()

export default function MarketingLayout() {
  const [open, setOpen] = useState(false)
  const { user } = useAuth()
  const showAuthority = USE_SAMPLE_DATA || user?.role === 'admin'
  const showSignIn = !USE_SAMPLE_DATA && !user
  return (
    <div className="min-h-screen bg-ink-950">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-400 focus:px-4 focus:py-2 focus:text-ink-950">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-white/6 bg-ink-950/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className="text-sm text-slate-400 transition hover:text-white">{l.label}</a>
            ))}
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            {showSignIn && <Button as={Link} to="/login" variant="ghost" size="sm">Sign in</Button>}
            {showAuthority && <Button as={Link} to="/admin" variant="ghost" size="sm">Authority view</Button>}
            {user && user.role !== 'admin' && <Button as={Link} to={homeFor(user)} variant="ghost" size="sm">My dashboard</Button>}
            {user?.role !== 'admin' && <Button as={Link} to="/app/report" size="sm">Report an issue</Button>}
          </div>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-xl text-slate-300 hover:bg-white/6 md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
        {open && (
          <nav id="mobile-menu" aria-label="Mobile" className="space-y-1 border-t border-white/6 px-4 py-4 md:hidden">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-3 text-slate-300 hover:bg-white/5">{l.label}</a>
            ))}
            {showSignIn && <Link to="/login" className="block rounded-lg px-3 py-3 text-slate-300 hover:bg-white/5">Sign in</Link>}
            {showAuthority && <Link to="/admin" className="block rounded-lg px-3 py-3 text-slate-300 hover:bg-white/5">Authority view</Link>}
            {user && user.role !== 'admin' && <Link to={homeFor(user)} className="block rounded-lg px-3 py-3 text-slate-300 hover:bg-white/5">My dashboard</Link>}
            {user?.role !== 'admin' && <Button as={Link} to="/app/report" className="mt-3 w-full">Report an issue</Button>}
          </nav>
        )}
      </header>
      <main id="content"><Outlet /></main>
      <footer className="border-t border-white/8 bg-ink-900/50">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm text-slate-400">Helping residents and local authorities find, prioritise and fix the problems that make streets unsafe.</p>
          </div>
          <div>
            <h2 className="font-sans text-sm font-semibold text-white">Platform</h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li><Link className="hover:text-white" to="/app/report">Report an issue</Link></li>
              <li><Link className="hover:text-white" to="/app">Citizen dashboard</Link></li>
              {showAuthority && <li><Link className="hover:text-white" to="/admin">Authority dashboard</Link></li>}
            </ul>
          </div>
          <div>
            <h2 className="font-sans text-sm font-semibold text-white">Learn more</h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li><a className="hover:text-white" href="#how-it-works">How it works</a></li>
              <li><a className="hover:text-white" href="#categories">Issue types</a></li>
              <li><a className="hover:text-white" href="#impact">Community impact</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/6 py-5 text-center text-xs text-slate-500">
          © {YEAR} CivicSense AI. Map data © OpenStreetMap contributors.
        </div>
      </footer>
    </div>
  )
}
