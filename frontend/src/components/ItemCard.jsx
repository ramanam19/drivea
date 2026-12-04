import { useEffect, useRef, useState } from 'react'
import {
  Folder, File, FileImage, FileVideo, FileAudio, FileText,
  EllipsisVertical, Share2, Pencil, FolderInput, Trash2, Link2,
} from 'lucide-react'
import { formatBytes, formatDate, getFileKind } from '../utils/format'

const kindIcon = {
  image: FileImage,
  video: FileVideo,
  audio: FileAudio,
  pdf: FileText,
  other: File,
}

const actions = [
  { type: 'share', label: 'Share', icon: Share2 },
  { type: 'rename', label: 'Rename', icon: Pencil },
  { type: 'move', label: 'Move', icon: FolderInput },
  { type: 'delete', label: 'Delete', icon: Trash2, danger: true },
]

export default function ItemCard({ item, onOpen, onAction }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  // Close the menu when clicking anywhere outside it
  useEffect(() => {
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const isFolder = item.type === 'folder'
  const Icon = isFolder ? Folder : kindIcon[getFileKind(item)]

  return (
    <div className="relative rounded-xl border border-slate-200 bg-white p-4 transition hover:shadow-md">
      <button onClick={() => onOpen(item)} className="flex w-full flex-col items-center text-center">
        <Icon size={44} className={isFolder ? 'text-amber-400' : 'text-blue-500'} />
        <p className="mt-3 w-full truncate text-sm font-medium text-slate-900">{item.name}</p>
        <p className="text-xs text-slate-500">
          {isFolder ? formatDate(item.createdAt) : `${formatBytes(item.size)} · ${formatDate(item.createdAt)}`}
        </p>
      </button>

      {item.shareToken && (
        <Link2 size={14} className="absolute left-3 top-3 text-blue-500" title="Shared" />
      )}

      <div ref={menuRef} className="absolute right-2 top-2">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="More options"
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
        >
          <EllipsisVertical size={18} />
        </button>

        {menuOpen && (
          <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
            {actions.map(({ type, label, icon: ActionIcon, danger }) => (
              <button
                key={type}
                onClick={() => {
                  setMenuOpen(false)
                  onAction(type, item)
                }}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-100 ${
                  danger ? 'text-red-600' : 'text-slate-700'
                }`}
              >
                <ActionIcon size={16} />
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}