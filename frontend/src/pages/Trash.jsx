import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Folder, RotateCcw, Trash2 } from 'lucide-react'
import ConfirmModal from '../components/ConfirmModal'
import Spinner from '../components/Spinner'
import { kindIcon } from '../utils/icons'
import { formatBytes, formatDate, getFileKind } from '../utils/format'

export default function Trash() {
  const { search, drive } = useOutletContext()
  const [confirm, setConfirm] = useState(null) // { type: 'forever', item } | { type: 'empty' }
  const [busyId, setBusyId] = useState(null)

  if (drive.loading) return <Spinner label="Loading your files..." />

  // Only show the item the user actually deleted, not everything inside a deleted folder
  const trashed = drive.items.filter((item) => item.trashed)
  const trashedIds = new Set(trashed.map((item) => item.id))
  const roots = trashed.filter((item) => item.parentId === null || !trashedIds.has(item.parentId))

  const query = search.trim().toLowerCase()
  const visible = roots
    .filter((item) => item.name.toLowerCase().includes(query))
    .sort((a, b) => new Date(b.trashedAt) - new Date(a.trashedAt))

  // "My Drive / Documents": where the item used to live
  const locationOf = (item) =>
    ['My Drive', ...drive.getPath(item.parentId).map((folder) => folder.name)].join(' / ')

  const handleRestore = async (item) => {
    setBusyId(item.id)
    try {
      await drive.restoreItem(item.id)
      toast.success(`Restored "${item.name}"`)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Trash</h1>
        <button
          onClick={() => setConfirm({ type: 'empty' })}
          disabled={roots.length === 0}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 size={16} /> Empty trash
        </button>
      </div>
      <p className="mb-6 text-sm text-slate-500">
        Items in the trash still use storage until you delete them forever.
      </p>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-slate-400">
          <Trash2 size={56} />
          <p className="mt-3 text-sm">
            {query ? 'No deleted items match your search' : 'The trash is empty'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {visible.map((item) => {
            const isFolder = item.type === 'folder'
            const Icon = isFolder ? Folder : kindIcon[getFileKind(item)]
            return (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <Icon
                  size={22}
                  className={`shrink-0 ${isFolder ? 'text-amber-400' : 'text-blue-500'}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    From {locationOf(item)} · Deleted {formatDate(item.trashedAt)}
                    {!isFolder && ` · ${formatBytes(item.size)}`}
                  </p>
                </div>
                <button
                  onClick={() => handleRestore(item)}
                  disabled={busyId === item.id}
                  aria-label={`Restore ${item.name}`}
                  title="Restore"
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                >
                  <RotateCcw size={18} />
                </button>
                <button
                  onClick={() => setConfirm({ type: 'forever', item })}
                  disabled={busyId === item.id}
                  aria-label={`Delete ${item.name} forever`}
                  title="Delete forever"
                  className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 size={18} />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {confirm?.type === 'forever' && (
        <ConfirmModal
          title="Delete forever?"
          message={
            <>
              <span className="font-medium text-slate-900">{confirm.item.name}</span>
              {confirm.item.type === 'folder' ? ' and everything inside it' : ''} will be
              permanently deleted and its storage freed. This can't be undone.
            </>
          }
          confirmLabel="Delete forever"
          busyLabel="Deleting..."
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            await drive.deleteForever(confirm.item.id)
            toast.success('Deleted forever')
            setConfirm(null)
          }}
        />
      )}

      {confirm?.type === 'empty' && (
        <ConfirmModal
          title="Empty trash?"
          message={`Everything in the trash (${roots.length} ${
            roots.length === 1 ? 'item' : 'items'
          }) will be permanently deleted and its storage freed. This can't be undone.`}
          confirmLabel="Empty trash"
          busyLabel="Deleting..."
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            await drive.emptyTrash()
            toast.success('Trash emptied')
            setConfirm(null)
          }}
        />
      )}
    </div>
  )
}