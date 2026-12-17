import { LoaderCircle } from 'lucide-react'

const VARIANTS = {
  primary:
    'bg-emerald-400 text-ink-950 shadow-[0_8px_28px_-8px_rgba(52,211,153,0.6)] hover:bg-emerald-300',
  secondary: 'bg-white/5 text-slate-100 ring-1 ring-inset ring-white/12 hover:bg-white/10',
  ghost: 'text-slate-300 hover:bg-white/6 hover:text-white',
}
const SIZES = {
  sm: 'h-9 gap-1.5 px-3.5 text-sm',
  md: 'h-11 gap-2 px-5 text-sm',
  lg: 'h-12 gap-2 px-6 text-base',
}

/** Renders a <button> by default; pass `as={Link} to="..."` for navigation. */
export default function Button({
  as: Component = 'button',
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  loading = false,
  disabled = false,
  className = '',
  children,
  ...props
}) {
  const extra = Component === 'button' ? { type: 'button', ...props, disabled: disabled || loading } : props
  return (
    <Component
      aria-busy={loading || undefined}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl font-semibold transition duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...extra}
    >
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : Icon && <Icon className="size-4" aria-hidden="true" />}
      {children}
      {IconRight && !loading && <IconRight className="size-4" aria-hidden="true" />}
    </Component>
  )
}
