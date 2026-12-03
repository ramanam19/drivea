import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'

export default function Dashboard() {
  const { user, logout } = useApp()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">
        Hello, {user ? user.name : 'guest'}!
      </h1>
      <p className="mt-1 text-slate-500">Your files will live here.</p>
      <button
        onClick={handleLogout}
        className="mt-4 rounded-lg bg-slate-800 px-4 py-2 text-sm text-white hover:bg-slate-700"
      >
        Log out
      </button>
    </div>
  )
}