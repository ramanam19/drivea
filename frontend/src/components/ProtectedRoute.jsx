import { Navigate, Outlet } from 'react-router-dom'
import { useApp } from '../context/AppContext'

export default function ProtectedRoute() {
  const { user } = useApp()

  // Not logged in? Send them to the login page.
  if (!user) return <Navigate to="/login" replace />

  // Logged in? Show whatever page is nested inside.
  return <Outlet />
}