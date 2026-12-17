import { ArrowRight, Camera, Layers, MapPin, ScanSearch, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import TriageScene from '../components/landing/TriageScene'
import Button from '../components/ui/Button'
import IssueImage from '../components/ui/IssueImage'
import SampleDataBadge from '../components/ui/SampleDataBadge'
import { CountUp } from '../components/ui/StatCard'
import { ErrorState, LoadingRegion, Skeleton } from '../components/ui/States'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { CATEGORY_LIST } from '../lib/constants'
import { analyticsService } from '../services/complaintsService'
import { USE_SAMPLE_DATA } from '../services/dataSource'

const STEPS = [
  { icon: Camera, title: 'Snap and share', text: 'Take a photo, add a short description and drop a pin. It works from any phone and takes about a minute.' },
  { icon: ScanSearch, title: 'AI identifies the issue', text: 'An image model checks the photo and confirms whether it shows a pothole, garbage or a broken streetlight.' },
  { icon: Layers, title: 'Duplicates merge, priority is scored', text: 'Reports of the same problem are grouped, then ranked by severity, location and how many neighbours flagged it.' },
  { icon: Wrench, title: 'Authorities act, you stay informed', text: 'Teams update the status as work progresses, and you can follow every step from your dashboard.' },
]

function Impact() {
  const { data, error, loading, reload } = useAsync(() => analyticsService.impact(), [])
  const items = data && [
    { value: data.reports, label: 'Reports submitted' },
    { value: data.resolved, label: 'Issues resolved' },
    { value: data.avgResponseHours, label: 'Hours to first response, on average' },
    { value: data.duplicatesMerged, label: 'Duplicate reports merged' },
  ]
  return (
    <section id="impact" className="scroll-mt-20 border-y border-white/8 bg-ink-900/50">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mb-10 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 className="text-3xl font-semibold">What the community has changed</h2>
          <SampleDataBadge />
        </div>
        {error ? (
          <ErrorState error={error} onRetry={reload} title="Community figures are unavailable" />
        ) : loading ? (
          <LoadingRegion label="Loading community impact">
            <div className="grid grid-cols-2 gap-8 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
          </LoadingRegion>
        ) : (
          <dl className="grid grid-cols-2 gap-y-10 lg:grid-cols-4 lg:divide-x lg:divide-white/8">
            {items.map((s) => (
              <div key={s.label} className="lg:px-8 lg:first:pl-0">
                <dd className="order-1 font-display text-4xl font-semibold text-white sm:text-5xl">{s.value == null ? <span aria-label="Not available yet">–</span> : <CountUp value={s.value} />}</dd>
                <dt className="mt-2 max-w-[14rem] text-sm text-slate-400">{s.label}</dt>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  )
}

export default function Landing() {
  usePageTitle()
  const { user } = useAuth()
  const showAuthority = USE_SAMPLE_DATA || user?.role === 'admin'
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-40 -top-40 size-[34rem] rounded-full bg-emerald-500/12 blur-3xl" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]"
          style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '44px 44px' }}
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:py-24">
          <div className="animate-rise">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-emerald-400/10 px-3.5 py-1.5 text-sm text-emerald-300 ring-1 ring-inset ring-emerald-400/20">
              <MapPin className="size-4" aria-hidden="true" /> Civic reporting, powered by AI
            </p>
            <h1 className="text-balance text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-[3.4rem]">
              Report city problems in seconds. Watch them get fixed.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-400">
              Snap a photo and drop a pin. CivicSense AI identifies the issue, merges duplicate reports and ranks what is most urgent, so authorities fix the right things first.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button as={Link} to="/app/report" size="lg" iconRight={ArrowRight}>Report an issue</Button>
              {showAuthority ? (
                <Button as={Link} to="/admin" size="lg" variant="secondary">See the authority view</Button>
              ) : (
                <Button as="a" href="#how-it-works" size="lg" variant="secondary">See how it works</Button>
              )}
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-400">
              {CATEGORY_LIST.map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  <c.icon className={`size-4 ${c.iconText}`} aria-hidden="true" /> {c.plural}
                </li>
              ))}
            </ul>
          </div>
          <TriageScene />
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.3fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 className="text-3xl font-semibold sm:text-4xl">From a photo to a fixed street</h2>
            <p className="mt-4 max-w-md text-slate-400">Four steps, with the heavy lifting handled for you. Nobody has to chase a form, a phone line or a spreadsheet.</p>
          </div>
          <ol className="relative space-y-10 before:absolute before:bottom-4 before:left-[1.4rem] before:top-4 before:w-px before:bg-gradient-to-b before:from-emerald-400/60 before:to-white/5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative flex gap-5">
                <span className="relative z-10 grid size-11 shrink-0 place-items-center rounded-full bg-ink-900 text-emerald-300 ring-1 ring-emerald-400/40">
                  <s.icon className="size-5" aria-hidden="true" />
                  <span className="sr-only">Step {i + 1}:</span>
                </span>
                <div className="pt-1.5">
                  <h3 className="text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1.5 max-w-lg text-slate-400">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-24 sm:px-6">
        <h2 className="max-w-xl text-3xl font-semibold sm:text-4xl">Three problems residents report most</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {CATEGORY_LIST.map((c) => (
            <Link
              key={c.id}
              to={`/app/report?category=${c.id}`}
              className="group overflow-hidden rounded-3xl border border-white/8 bg-ink-850/80 transition hover:border-emerald-400/30 hover:bg-ink-800/80"
            >
              <IssueImage complaint={{ category: c.id }} className="h-44 w-full" iconSize="size-14" />
              <div className="p-6">
                <h3 className="text-xl font-semibold">{c.plural}</h3>
                <p className="mt-2 text-slate-400">{c.blurb}</p>
                <p className="mt-4 text-sm text-slate-500">{c.examples}</p>
                <p className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300">
                  Report {c.label.toLowerCase()} <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden="true" />
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <Impact />

      {/* Closing CTA */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-emerald-500/15 via-ink-850 to-ink-850 p-8 sm:p-14">
          <div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-emerald-400/15 blur-3xl" aria-hidden="true" />
          <h2 className="relative max-w-xl text-3xl font-semibold sm:text-4xl">See something broken? Tell the people who can fix it.</h2>
          <p className="relative mt-4 max-w-md text-slate-300">One photo and one pin is enough. We take care of the rest.</p>
          <Button as={Link} to="/app/report" size="lg" iconRight={ArrowRight} className="relative mt-8">Report an issue</Button>
        </div>
      </section>
    </>
  )
}
