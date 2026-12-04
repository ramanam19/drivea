import { createContext, useContext, useState } from 'react'

const AppContext = createContext(null)

const STORAGE_KEY = 'drivea_user'

export function AppProvider({ children }) {
  // Start with the saved user (if any) so a page refresh keeps you logged in
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  const saveUser = (u) => {
    setUser(u)
    if (u) localStorage.setItem(STORAGE_KEY, JSON.stringify(u))
    else localStorage.removeItem(STORAGE_KEY)
  }

  // TEMPORARY fake auth. Replaced by real API calls in Phase 8.
  const login = async (email) => {
    saveUser({
      id: 1,
      name: email.split('@')[0],
      email,
      storageUsed: 0,
      storageLimit: 1024 * 1024 * 1024, // 1 GB in bytes
    })
  }

  const register = async (name, email) => {
    saveUser({
      id: 1,
      name,
      email,
      storageUsed: 0,
      storageLimit: 1024 * 1024 * 1024,
    })
  }

  const logout = () => saveUser(null)

  const value = { user, login, register, logout }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// A small helper so components can write: const { user } = useApp()
// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside <AppProvider>')
  return context
}