import { createContext, useContext, useEffect, useState } from 'react'
import api, { getErrorMessage, unwrap } from '../lib/api'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const [attempt, setAttempt] = useState(0)

  // On startup (and on every retry), ask the server "who am I?"
  useEffect(() => {
    let cancelled = false
    api
      .get('/auth/me')
      .then(({ data }) => {
        if (!cancelled) setUser(data.user)
      })
      .catch((err) => {
        if (cancelled) return
        // 401 simply means "not logged in". Anything else (network down, server
        // error) means we DON'T KNOW, so we say so instead of logging the user out.
        if (err.response?.status !== 401) setSessionError(getErrorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const retrySession = () => {
    setSessionError('')
    setAuthLoading(true)
    setAttempt((n) => n + 1)
  }

  // If any request later says the session is gone, forget the user
  useEffect(() => {
    const onUnauthorized = () => setUser(null)
    window.addEventListener('drivea:unauthorized', onUnauthorized)
    return () => window.removeEventListener('drivea:unauthorized', onUnauthorized)
  }, [])

  const login = async (email, password) => {
    const { data } = await unwrap(() => api.post('/auth/login', { email, password }))
    setUser(data.user)
  }

  const register = async (name, email, password) => {
    const { data } = await unwrap(() =>
      api.post('/auth/register', { name, email, password })
    )
    setUser(data.user)
  }

  // If the server can't be reached, we are NOT logged out, so this throws
  const logout = async () => {
    await unwrap(() => api.post('/auth/logout'))
    setUser(null)
  }

  // Re-read the account (storage numbers) from the server
  const refreshUser = async () => {
    const { data } = await unwrap(() => api.get('/auth/me'))
    setUser(data.user)
  }

  const value = {
    user,
    authLoading,
    sessionError,
    retrySession,
    login,
    register,
    logout,
    refreshUser,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside <AppProvider>')
  return context
}