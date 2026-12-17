/**
 * SAMPLE ADAPTER — the only module that reads fixtures from src/data/sample.
 * Mimics the REST API (latency, errors, 404s) with an in-memory store so the whole UI
 * is interactive before the backend exists. Changes reset on page reload.
 *
 * Dev helpers: append ?simulate=error or ?simulate=empty to any URL to test those states.
 */
import { ApiError } from '../../services/apiClient'
import { SAMPLE_CITIZEN, SAMPLE_COMPLAINTS, SAMPLE_IMPACT, SAMPLE_TREND } from './complaints'

let store = structuredClone(SAMPLE_COMPLAINTS)
let nextId = 1050

const wait = (ms = 450) => new Promise((resolve) => setTimeout(resolve, ms + Math.random() * 250))
const simulation = () => new URLSearchParams(window.location.search).get('simulate')

async function simulate() {
  await wait()
  if (simulation() === 'error') throw new ApiError('Simulated server error (sample data mode).', { status: 500 })
}

function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

export async function getCurrentUser() {
  await wait(150)
  return SAMPLE_CITIZEN
}

export async function listComplaints({ mine = false } = {}) {
  await simulate()
  if (simulation() === 'empty') return []
  const items = mine ? store.filter((c) => c.reporterId === SAMPLE_CITIZEN.id) : store
  return structuredClone(items).sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt))
}

export async function listNearby(center) {
  await simulate()
  if (simulation() === 'empty') return []
  return store
    .filter((c) => c.reporterId !== SAMPLE_CITIZEN.id && c.status !== 'resolved')
    .map((c) => ({ ...structuredClone(c), distanceKm: distanceKm(center, c.location) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
}

export async function getComplaint(id) {
  await simulate()
  const found = store.find((c) => c.id === id)
  if (!found) throw new ApiError(`No complaint with ID ${id} exists.`, { status: 404 })
  return structuredClone(found)
}

export async function createComplaint({ photo, description, category, latitude, longitude, address }) {
  await simulate()
  const id = `CS-${nextId++}`
  const now = new Date().toISOString()
  const labels = { pothole: 'Pothole', garbage: 'Garbage accumulation', streetlight: 'Broken streetlight' }
  const record = {
    id,
    title: `${labels[category]} reported${address ? ` at ${address}` : ''}`,
    description,
    category,
    status: 'pending',
    priorityScore: 50,
    priorityFactors: { severity: 55, traffic: 45, duplicates: 20, age: 5 },
    duplicateCount: 0,
    aiConfidence: 0.9,
    reporterId: SAMPLE_CITIZEN.id,
    photoUrl: photo ? URL.createObjectURL(photo) : null,
    location: { lat: latitude, lng: longitude, address: address || 'Pinned location' },
    submittedAt: now,
    history: [{ status: 'pending', at: now, by: 'Citizen', note: 'Complaint submitted with photo and location.' }],
  }
  store = [record, ...store]
  return structuredClone(record)
}

export async function updateComplaintStatus(id, { status, note }) {
  await simulate()
  const target = store.find((c) => c.id === id)
  if (!target) throw new ApiError(`No complaint with ID ${id} exists.`, { status: 404 })
  target.status = status
  target.history.push({ status, at: new Date().toISOString(), by: 'Admin', note: note?.trim() || `Status changed to ${status.replace('_', ' ')}.` })
  return structuredClone(target)
}

export async function getAdminOverview() {
  await simulate()
  const count = (fn) => store.filter(fn).length
  return {
    totals: {
      total: store.length,
      pending: count((c) => c.status === 'pending'),
      inProgress: count((c) => c.status === 'in_progress'),
      resolved: count((c) => c.status === 'resolved'),
      highPriority: count((c) => c.priorityScore >= 70 && c.status !== 'resolved'),
    },
    trend: SAMPLE_TREND,
    byCategory: ['pothole', 'garbage', 'streetlight'].map((category) => ({ category, count: count((c) => c.category === category) })),
    byStatus: ['pending', 'in_progress', 'resolved'].map((status) => ({ status, count: count((c) => c.status === status) })),
  }
}

export async function getImpactStats() {
  await wait(250)
  return SAMPLE_IMPACT
}
