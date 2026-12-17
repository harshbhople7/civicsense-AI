import Card from '../ui/Card'
import Logo from '../ui/Logo'

/** Centred card used by the sign-in and registration pages. */
export default function AuthCard({ title, subtitle, children, footer }) {
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-ink-950 px-4 py-10">
      <div className="pointer-events-none absolute -right-32 -top-32 size-[28rem] rounded-full bg-emerald-500/12 blur-3xl" aria-hidden="true" />
      <div className="relative w-full max-w-md">
        <Logo className="mb-8" />
        <Card className="p-6 sm:p-8">
          <h1 className="text-2xl font-semibold">{title}</h1>
          {subtitle && <p className="mt-1.5 text-slate-400">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </Card>
        {footer && <p className="mt-6 text-center text-sm text-slate-400">{footer}</p>}
      </div>
    </div>
  )
}

const inputClass =
  'h-11 w-full rounded-xl border border-white/10 bg-ink-950/60 px-4 text-slate-100 placeholder:text-slate-600 focus:border-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400/30 aria-[invalid=true]:border-rose-400/50'

export function TextField({ id, label, error, hint, ...props }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-200">{label}</label>
      <input id={id} name={id} className={inputClass} aria-invalid={Boolean(error)} aria-describedby={describedBy} {...props} />
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-sm text-rose-300">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-2 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  )
}
