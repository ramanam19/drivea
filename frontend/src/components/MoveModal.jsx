import { useState } from 'react'
import toast from 'react-hot-toast'
import { Folder } from 'lucide-react'
import Modal from './Modal'

export default function MoveModal({ item, drive, onMove, onClose }) {
  const [selected, setSelected] = useState(item.parentId ?? 'root')
  const [busy, setBusy] = useState(false)
  // A dialog can't be dismissed while its request is running
  const close = busy ? () => {} : onClose
  
  // A folder can't go inside itself or its own subfolders
  const blocked = new Set([item.id, ...drive.getDescendantIds(item.id)])

  const options = [
    { id: 'root', label: 'My Drive' },
    ...drive.items
      .filter((i) => i.type === 'folder' && !i.trashed && !blocked.has(i.id))
      .filter((i) => !drive.getPath(i.id).some((p) => p.trashed))
      .map((f) => ({
        id: f.id,
        label: ['My Drive', ...drive.getPath(f.id).map((p) => p.name)].join(' / '),
      }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ]

  const unchanged = selected === (item.parentId ?? 'root')

  const handleMove = async () => {
    setBusy(true)
    try {
      await onMove(selected === 'root' ? null : selected)
    } catch (err) {
      toast.error(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={`Move "${item.name}"`} onClose={onClose}>
      <div className="max-h-64 space-y-1 overflow-y-auto">
        {options.map((opt) => (
          <label
            key={opt.id}
            className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm ${
              selected === opt.id ? 'bg-blue-50 text-blue-700' : 'hover:bg-slate-100'
            }`}
          >
            <input
              type="radio"
              name="destination"
              checked={selected === opt.id}
              onChange={() => setSelected(opt.id)}
            />
            <Folder size={16} className="shrink-0 text-amber-400" />
            <span className="truncate">{opt.label}</span>
          </label>
        ))}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button
          onClick={close}
          disabled={busy}
          className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          onClick={handleMove}
          disabled={unchanged || busy}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Moving...' : 'Move here'}
        </button>
      </div>
    </Modal>
  )
}