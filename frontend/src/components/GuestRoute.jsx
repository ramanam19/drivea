import { Navigate, Outlet } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import Spinner from './Spinner'

// For pages meant for visitors who are NOT logged in (login, register)
export default function GuestRoute() {
  const { user, authLoading } = useApp()

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner />
      </div>
    )
  }

  if (user) return <Navigate to="/dashboard" replace />

  return <Outlet />
}