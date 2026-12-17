import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import Logo from '../components/ui/Logo'
import { usePageTitle } from '../hooks/usePageTitle'

export default function NotFound() {
  usePageTitle('Page not found')
  return (
    <div className="grid min-h-screen place-items-center bg-ink-950 px-6 text-center">
      <div>
        <Logo className="mb-10" />
        <span className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-white/5 text-slate-400 ring-1 ring-white/10"><Compass className="size-7" aria-hidden="true" /></span>
        <h1 className="text-3xl font-semibold">This page isn’t on the map</h1>
        <p className="mx-auto mt-2 max-w-sm text-slate-400">The link may be broken, or the page may have moved.</p>
        <Button as={Link} to="/" className="mt-8">Go to the home page</Button>
      </div>
    </div>
  )
}
