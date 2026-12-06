import { Navigate, Outlet } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import Spinner from './Spinner'

export default function ProtectedRoute() {
  const { user, authLoading, sessionError, retrySession } = useApp()

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner />
      </div>
    )
  }

  // We couldn't check the session. That's not the same as being logged out.
  if (sessionError) {
    return (
      <div className="flex h-screen flex-col items-center justify-center px-4 text-center">
        <p className="text-sm text-red-600">{sessionError}</p>
        <button
          onClick={retrySession}
          className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Try again
        </button>
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />

  return <Outlet />
}