import { Navigate, Outlet } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import Spinner from './Spinner'

export default function ProtectedRoute() {
  const { user, authLoading } = useApp()

  // Don't decide until the server has answered
  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />

  return <Outlet />
}