import { CircleCheck, Clock, Construction, LightbulbOff, Trash2, Wrench } from 'lucide-react'

/** Default map centre (used for maps and "nearby" lookups). Configuration, not sample data. */
export const DEFAULT_MAP_CENTER = { lat: 12.9716, lng: 77.5946 }

export const CATEGORIES = {
  pothole: {
    id: 'pothole',
    label: 'Pothole',
    plural: 'Potholes',
    icon: Construction,
    blurb: 'Craters, cracks and broken road surfaces that put riders and vehicles at risk.',
    examples: 'Deep holes, collapsed edges, exposed rebar',
    art: 'from-orange-400/35 via-orange-500/10 to-transparent',
    iconText: 'text-orange-300',
    hex: '#fb923c',
  },
  garbage: {
    id: 'garbage',
    label: 'Garbage',
    plural: 'Garbage accumulation',
    icon: Trash2,
    blurb: 'Overflowing bins, illegal dumping and waste that has gone uncollected.',
    examples: 'Overflowing bins, dumped debris, uncollected waste',
    art: 'from-violet-400/35 via-violet-500/10 to-transparent',
    iconText: 'text-violet-300',
    hex: '#a78bfa',
  },
  streetlight: {
    id: 'streetlight',
    label: 'Streetlight',
    plural: 'Broken streetlights',
    icon: LightbulbOff,
    blurb: 'Dark or flickering lamps and damaged poles that make streets unsafe after sunset.',
    examples: 'Dead lamps, flickering lights, leaning poles',
    art: 'from-yellow-300/30 via-yellow-400/10 to-transparent',
    iconText: 'text-yellow-200',
    hex: '#fde047',
  },
}
export const CATEGORY_LIST = Object.values(CATEGORIES)

export const STATUSES = {
  pending: {
    id: 'pending',
    label: 'Pending',
    icon: Clock,
    badge: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
    dot: 'bg-amber-300',
    hex: '#fcd34d',
  },
  in_progress: {
    id: 'in_progress',
    label: 'In progress',
    icon: Wrench,
    badge: 'bg-sky-400/10 text-sky-300 ring-sky-400/25',
    dot: 'bg-sky-300',
    hex: '#7dd3fc',
  },
  resolved: {
    id: 'resolved',
    label: 'Resolved',
    icon: CircleCheck,
    badge: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
    dot: 'bg-emerald-300',
    hex: '#34d399',
  },
}
export const STATUS_LIST = Object.values(STATUSES)

export const PRIORITY_LEVELS = {
  high: { id: 'high', label: 'High', badge: 'bg-rose-400/10 text-rose-300 ring-rose-400/25', bar: 'bg-rose-400', hex: '#fb7185' },
  medium: { id: 'medium', label: 'Medium', badge: 'bg-amber-400/10 text-amber-300 ring-amber-400/25', bar: 'bg-amber-300', hex: '#fcd34d' },
  low: { id: 'low', label: 'Low', badge: 'bg-slate-400/10 text-slate-300 ring-slate-400/25', bar: 'bg-slate-400', hex: '#94a3b8' },
}

export function getPriorityLevel(score) {
  if (score >= 70) return PRIORITY_LEVELS.high
  if (score >= 40) return PRIORITY_LEVELS.medium
  return PRIORITY_LEVELS.low
}
