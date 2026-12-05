import { createContext, useContext, useEffect, useState } from 'react'
import api, { unwrap } from '../lib/api'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  // On startup, ask the server "who am I?" The login cookie answers.
  useEffect(() => {
    let cancelled = false
    api
      .get('/auth/me')
      .then(({ data }) => {
        if (!cancelled) setUser(data.user)
      })
      .catch(() => {}) // a 401 here just means "not logged in"
      .finally(() => {
        if (!cancelled) setAuthLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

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

  const logout = async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // even if this fails, we still forget the user locally
    }
    setUser(null)
  }

  // The server tells us the new total after uploads and deletes
  const setStorageUsed = (bytes) =>
    setUser((current) => (current ? { ...current, storageUsed: bytes } : current))

  const value = { user, authLoading, login, register, logout, setStorageUsed }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside <AppProvider>')
  return context
}