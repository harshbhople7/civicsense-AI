import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CATEGORIES, STATUSES } from '../../lib/constants'

const axis = { stroke: '#475569', tick: { fill: '#94a3b8', fontSize: 12 }, tickLine: false, axisLine: false }
const tooltipStyle = {
  contentStyle: { background: '#111d38', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, color: '#e2e8f0', fontSize: 13 },
  labelStyle: { color: '#94a3b8' },
  cursor: { stroke: 'rgba(255,255,255,0.15)' },
}

export function TrendChart({ data }) {
  return (
    <div className="h-64" role="img" aria-label="Weekly reports submitted versus resolved over the last eight weeks">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: -18, right: 8, top: 8 }}>
          <defs>
            <linearGradient id="gReports" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7dd3fc" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#7dd3fc" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gResolved" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="week" {...axis} />
          <YAxis {...axis} />
          <Tooltip {...tooltipStyle} />
          <Area type="monotone" dataKey="reports" name="Reported" stroke="#7dd3fc" strokeWidth={2} fill="url(#gReports)" />
          <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#34d399" strokeWidth={2} fill="url(#gResolved)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CategoryChart({ data }) {
  const rows = data.map((d) => ({ name: CATEGORIES[d.category].label, count: d.count, fill: CATEGORIES[d.category].hex }))
  return (
    <div className="h-56" role="img" aria-label="Complaints by category">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 16 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={84} {...axis} />
          <Tooltip {...tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
          <Bar dataKey="count" name="Complaints" radius={[0, 8, 8, 0]} barSize={22}>
            {rows.map((r) => <Cell key={r.name} fill={r.fill} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function StatusChart({ data }) {
  const rows = data.map((d) => ({ name: STATUSES[d.status].label, value: d.count, fill: STATUSES[d.status].hex }))
  const total = rows.reduce((sum, r) => sum + r.value, 0)
  return (
    <div className="flex items-center gap-6">
      <div className="relative size-40 shrink-0" role="img" aria-label="Complaints by status">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="value" innerRadius={52} outerRadius={74} paddingAngle={3} stroke="none">
              {rows.map((r) => <Cell key={r.name} fill={r.fill} />)}
            </Pie>
            <Tooltip {...tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="font-display text-2xl font-semibold text-white">{total}</p>
            <p className="text-xs text-slate-500">total</p>
          </div>
        </div>
      </div>
      <ul className="space-y-2.5 text-sm">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-2.5">
            <span className="size-2.5 rounded-full" style={{ background: r.fill }} aria-hidden="true" />
            <span className="text-slate-300">{r.name}</span>
            <span className="ml-auto pl-4 tabular-nums text-slate-500">{r.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
