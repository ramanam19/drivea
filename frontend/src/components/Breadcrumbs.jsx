import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

export default function Breadcrumbs({ path }) {
  return (
    <nav className="flex flex-wrap items-center gap-1 text-sm">
      {path.length === 0 ? (
        <span className="text-xl font-bold text-slate-900">My Drive</span>
      ) : (
        <Link to="/dashboard" className="text-slate-500 hover:text-blue-600">
          My Drive
        </Link>
      )}

      {path.map((folder, index) => {
        const isLast = index === path.length - 1
        return (
          <span key={folder.id} className="flex items-center gap-1">
            <ChevronRight size={16} className="text-slate-400" />
            {isLast ? (
              <span className="text-xl font-bold text-slate-900">{folder.name}</span>
            ) : (
              <Link
                to={`/dashboard/folder/${folder.id}`}
                className="text-slate-500 hover:text-blue-600"
              >
                {folder.name}
              </Link>
            )}
          </span>
        )
      })}
    </nav>
  )
}