import { NavLink, useNavigate } from 'react-router-dom'
import { Cloud, HardDrive, Link2, Trash2, LogOut, Plus } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { formatBytes } from '../utils/format'

const links = [
  { to: '/dashboard', label: 'My Drive', icon: HardDrive },
  { to: '/shared', label: 'Shared Links', icon: Link2 },
  { to: '/trash', label: 'Trash', icon: Trash2 },
]

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useApp()
  const navigate = useNavigate()

  const used = user?.storageUsed ?? 0
  const limit = user?.storageLimit ?? 1
  const percent = Math.min(100, Math.round((used / limit) * 100))
  const nearlyFull = percent >= 90

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <>
      {/* Dark overlay behind the sidebar on phones */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo */}
        <div className="flex items-center gap-2 px-5 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Cloud size={20} />
          </div>
          <span className="text-xl font-bold text-slate-900">Drivea</span>
        </div>

        {/* "New" button: we wire this up in Phase 4 */}
        <div className="px-4">
          <button className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700">
            <Plus size={18} />
            New
          </button>
        </div>

        {/* Navigation links */}
        <nav className="mt-4 flex-1 space-y-1 px-3">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Storage meter */}
        <div className="border-t border-slate-200 px-5 py-4">
          <div className="mb-2 flex justify-between text-xs text-slate-500">
            <span>Storage</span>
            <span>{percent}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all ${
                nearlyFull ? 'bg-red-500' : 'bg-blue-600'
              }`}
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {formatBytes(used)} of {formatBytes(limit)} used
          </p>
        </div>

        {/* User and logout */}
        <div className="flex items-center gap-3 border-t border-slate-200 px-4 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold uppercase text-blue-700">
            {user?.name?.[0] ?? '?'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{user?.name}</p>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            aria-label="Log out"
            title="Log out"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
    </>
  )
}