import { CircleCheck, Layers, Wrench } from 'lucide-react'

// Pin positions are percentages of the scene; colour encodes priority.
const PINS = [
  { x: 18, y: 22, c: '#fcd34d' },
  { x: 58, y: 14, c: '#94a3b8' },
  { x: 40, y: 38, c: '#fb7185', live: true },
  { x: 80, y: 30, c: '#fb7185' },
  { x: 70, y: 52, c: '#fcd34d' },
  { x: 90, y: 62, c: '#34d399' },
  { x: 10, y: 52, c: '#94a3b8' },
]

function CityMap() {
  return (
    <svg viewBox="0 0 500 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true">
      <rect width="500" height="400" fill="#0b1630" />
      <rect x="205" y="28" width="115" height="62" rx="14" fill="#34d399" opacity="0.1" />
      <path d="M-10 350 C 120 318, 250 392, 510 330" stroke="#38bdf8" strokeOpacity="0.16" strokeWidth="26" fill="none" />
      <g stroke="#1a2a4e" fill="none" strokeLinecap="round">
        <path d="M-10 120 C 120 100, 220 160, 510 120" strokeWidth="15" />
        <path d="M-10 290 L 510 250" strokeWidth="15" />
        <path d="M140 -10 L 190 410" strokeWidth="15" />
        <path d="M360 -10 C 340 120, 400 260, 380 410" strokeWidth="15" />
        <path d="M-10 200 L 510 190" strokeWidth="7" />
        <path d="M270 -10 L 282 410" strokeWidth="7" />
        <path d="M62 -10 L 82 410" strokeWidth="6" />
        <path d="M440 -10 L 470 410" strokeWidth="6" />
      </g>
      <g stroke="#2c4172" strokeWidth="1.2" strokeDasharray="6 9" fill="none" opacity="0.7">
        <path d="M-10 290 L 510 250" />
        <path d="M140 -10 L 190 410" />
      </g>
    </svg>
  )
}

export default function TriageScene() {
  return (
    <div
      className="relative h-[27rem] overflow-hidden rounded-3xl bg-ink-900 ring-1 ring-white/10 shadow-[0_40px_80px_-30px_rgba(16,185,129,0.25)] sm:h-[29rem]"
      role="img"
      aria-label="Illustration: a city map with report pins and an AI-classified pothole report with high priority"
    >
      <CityMap />

      {PINS.map((p, i) => (
        <span
          key={i}
          className="absolute animate-drop"
          style={{ left: `${p.x}%`, top: `${p.y}%`, animationDelay: `${0.5 + i * 0.16}s` }}
        >
          {p.live && <span className="absolute inset-0 animate-pulse-ring rounded-full" style={{ background: p.c, animationDelay: '1.8s' }} />}
          <span className="map-pin relative" style={{ '--c': p.c }} />
        </span>
      ))}

      <div className="absolute right-4 top-4 hidden items-center gap-2 rounded-xl bg-ink-950/85 px-3 py-2 text-xs text-slate-200 ring-1 ring-white/10 backdrop-blur sm:flex animate-rise [animation-delay:1.9s]">
        <Wrench className="size-3.5 text-sky-300" aria-hidden="true" /> Field team assigned · Ward 78
      </div>

      <div className="absolute inset-x-4 bottom-4 animate-rise rounded-2xl bg-ink-950/90 p-4 ring-1 ring-white/12 backdrop-blur-md [animation-delay:1.1s] sm:right-auto sm:w-[19rem]">
        <div className="relative h-28 overflow-hidden rounded-xl bg-gradient-to-br from-slate-600 to-slate-800">
          <div className="absolute left-[34%] top-[30%] h-12 w-24 rounded-[50%] bg-black/70 shadow-[inset_0_4px_10px_rgba(0,0,0,0.9)]" />
          <div className="absolute left-[26%] top-[18%] h-[4.25rem] w-36 rounded-md border-2 border-dashed border-emerald-300">
            <span className="absolute -top-px left-0 -translate-y-full rounded-t-md bg-emerald-300 px-1.5 py-0.5 text-[11px] font-semibold text-ink-950">Pothole 94%</span>
          </div>
          <div className="absolute inset-x-0 top-0 h-px animate-scan bg-emerald-300 shadow-[0_0_12px_2px_#34d399] [animation-delay:1.6s] [animation-iteration-count:2]" />
        </div>
        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="font-semibold text-white">Priority</span>
          <span className="rounded-full bg-rose-400/10 px-2.5 py-0.5 text-xs font-medium text-rose-300 ring-1 ring-inset ring-rose-400/25">High · 86</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full w-[86%] rounded-full bg-rose-400" /></div>
        <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
          <Layers className="size-3.5 text-emerald-300" aria-hidden="true" /> 3 duplicate reports merged
          <CircleCheck className="ml-auto size-3.5 text-emerald-300" aria-hidden="true" />
        </p>
      </div>
    </div>
  )
}
