import { useOutletContext } from 'react-router-dom'
import { useApp } from '../context/AppContext'

export default function Dashboard() {
  const { user } = useApp()
  const { search, sortBy, sortOrder } = useOutletContext()

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">My Drive</h1>
      <p className="mt-1 text-slate-500">Hello, {user?.name}! Your files will live here.</p>

      <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
        <p>Search: "{search}"</p>
        <p>
          Sort: {sortBy} ({sortOrder})
        </p>
      </div>
    </div>
  )
}