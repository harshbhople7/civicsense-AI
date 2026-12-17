const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
const API_ORIGIN = /^https?:\/\//.test(BASE_URL) ? new URL(BASE_URL).origin : ''
const DEFAULT_TIMEOUT_MS = 10000

/** Fired when the server says the session is gone, so the app can send the user to sign in. */
export const UNAUTHORIZED_EVENT = 'civicsense:unauthorized'

export class ApiError extends Error {
  constructor(message, { status = null, data = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
    this.code = data?.error?.code ?? null
    /** Per-field validation messages from a 422, e.g. { email: 'Enter a valid email address.' } */
    this.fields = data?.error?.fields ?? null
  }
}

/** Turns a server path like /api/uploads/x.png into a URL the browser can load (needed when the API is on another origin). */
export const assetUrl = (path) => (path ? `${API_ORIGIN}${path}` : null)

/**
 * Fetch wrapper: JSON or FormData in, unwrapped `data` out, timeout, and normalised errors.
 * The server always answers { success, data } or { success: false, error }.
 * Cookies are sent so the session works; X-Requested-With is the CSRF guard the API requires.
 */
async function request(path, { method = 'GET', body, headers = {}, timeout = DEFAULT_TIMEOUT_MS } = {}) {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'CivicSense',
        // FormData sets its own multipart boundary header; only JSON needs it explicitly.
        ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
      signal: controller.signal,
    })

    let payload = null
    try {
      payload = await response.json()
    } catch {
      // Non-JSON body (for example a proxy error page); leave payload as null.
    }

    if (!response.ok) {
      if (response.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
      throw new ApiError(payload?.error?.message || `Request failed with status ${response.status}`, { status: response.status, data: payload })
    }
    return payload && payload.success === true ? payload.data : payload
  } catch (err) {
    if (err instanceof ApiError) throw err
    if (err.name === 'AbortError') throw new ApiError('The server took too long to respond.')
    throw new ApiError('Unable to reach the server. Is the backend running?')
  } finally {
    clearTimeout(timer)
  }
}

export const apiClient = {
  request,
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
}
