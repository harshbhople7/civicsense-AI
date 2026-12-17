import { useCallback, useEffect, useMemo, useState } from 'react'
import { UNAUTHORIZED_EVENT } from '../services/apiClient'
import { authService } from '../services/complaintsService'
import { AuthContext } from './authContext'

export default function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, ready: false })

  // Ask the server who we are (the session lives in an HttpOnly cookie the page cannot read).
  useEffect(() => {
    let cancelled = false
    authService.me().then(
      (user) => !cancelled && setState({ user, ready: true }),
      () => !cancelled && setState({ user: null, ready: true }),
    )
    return () => {
      cancelled = true
    }
  }, [])

  // If any request discovers the session has expired, drop the user so route guards redirect to sign-in.
  useEffect(() => {
    const onUnauthorized = () => setState({ user: null, ready: true })
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
  }, [])

  const login = useCallback(async (credentials) => {
    const user = await authService.login(credentials)
    setState({ user, ready: true })
    return user
  }, [])

  const register = useCallback(async (details) => {
    const user = await authService.register(details)
    setState({ user, ready: true })
    return user
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      setState({ user: null, ready: true })
    }
  }, [])

  const value = useMemo(() => ({ ...state, login, register, logout }), [state, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
