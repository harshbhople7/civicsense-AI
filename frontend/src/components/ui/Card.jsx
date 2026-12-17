export default function Card({ as: Component = 'div', className = '', children, ...props }) {
  return (
    <Component
      className={`rounded-2xl border border-white/8 bg-ink-850/80 shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset] ${className}`}
      {...props}
    >
      {children}
    </Component>
  )
}
