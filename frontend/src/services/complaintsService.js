/**
 * Complaint, analytics and auth data access. Each function returns the same shapes whether the data
 * comes from the sample adapter (VITE_USE_SAMPLE_DATA=true) or the real Flask API, so pages never know the difference.
 *
 * Real API (all under /api, session cookie auth):
 *   POST /auth/register · POST /auth/login · POST /auth/logout · GET /auth/me
 *   POST /complaints (multipart) · GET /complaints/mine · GET /complaints/nearby · GET /complaints/:id
 *   PATCH /complaints/:id/status · PUT /complaints/:id/image
 *   GET /admin/complaints · GET /admin/stats · GET /public/impact
 */
import * as sample from '../data/sample/sampleAdapter'
import { apiClient, assetUrl } from './apiClient'
import { USE_SAMPLE_DATA } from './dataSource'

const pick = (sampleFn, apiFn) => (...args) => (USE_SAMPLE_DATA ? sampleFn(...args) : apiFn(...args))
const withPhoto = (c) => ({ ...c, photoUrl: assetUrl(c.photoUrl) })
const withPhotos = (list) => list.map(withPhoto)

export const complaintsService = {
  list: pick(sample.listComplaints, ({ mine = false } = {}) =>
    (mine ? apiClient.get('/complaints/mine') : apiClient.get('/admin/complaints?limit=200')).then(withPhotos)),
  nearby: pick(sample.listNearby, ({ lat, lng }) => apiClient.get(`/complaints/nearby?lat=${lat}&lng=${lng}`).then(withPhotos)),
  get: pick(sample.getComplaint, (id) => apiClient.get(`/complaints/${encodeURIComponent(id)}`).then(withPhoto)),
  updateStatus: pick(sample.updateComplaintStatus, (id, { status, note }) =>
    apiClient.patch(`/complaints/${encodeURIComponent(id)}/status`, { status, ...(note?.trim() ? { note: note.trim() } : {}) }).then(withPhoto)),
  create: pick(sample.createComplaint, (fields) => {
    const form = new FormData()
    form.append('photo', fields.photo)
    form.append('description', fields.description)
    form.append('category', fields.category)
    form.append('latitude', fields.latitude)
    form.append('longitude', fields.longitude)
    if (fields.address) form.append('address', fields.address)
    return apiClient.post('/complaints', form, { timeout: 60000 }).then(withPhoto)
  }),
}

export const analyticsService = {
  overview: pick(sample.getAdminOverview, () => apiClient.get('/admin/stats')),
  impact: pick(sample.getImpactStats, () => apiClient.get('/public/impact')),
}

export const authService = {
  me: pick(async () => ({ ...(await sample.getCurrentUser()), role: 'citizen' }), () => apiClient.get('/auth/me')),
  login: ({ email, password }) => apiClient.post('/auth/login', { email, password }),
  register: ({ name, email, password }) => apiClient.post('/auth/register', { name, email, password }),
  logout: () => apiClient.post('/auth/logout', {}),
}
