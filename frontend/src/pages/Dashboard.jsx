import { useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FolderPlus, Upload, FolderOpen } from 'lucide-react'
import Breadcrumbs from '../components/Breadcrumbs'
import FileGrid from '../components/FileGrid'
import NameModal from '../components/NameModal'
import DeleteModal from '../components/DeleteModal'
import MoveModal from '../components/MoveModal'
import ShareModal from '../components/ShareModal'
import PreviewModal from '../components/PreviewModal'

export default function Dashboard() {
  const { search, sortBy, sortOrder, drive } = useOutletContext()
  const { folderId } = useParams()
  const navigate = useNavigate()
  const fileInput = useRef(null)
  const [modal, setModal] = useState(null) // { type, id } or null

  const parentId = folderId ?? null
  const currentFolder = parentId ? drive.getItem(parentId) : null
  const folderMissing =
    parentId &&
    (!currentFolder ||
      currentFolder.type !== 'folder' ||
      drive.getPath(parentId).some((folder) => folder.trashed))

  if (folderMissing) {
    return (
      <div className="py-20 text-center">
        <p className="text-slate-600">This folder doesn't exist or was moved to trash.</p>
        <Link to="/dashboard" className="mt-3 inline-block text-blue-600 hover:underline">
          Back to My Drive
        </Link>
      </div>
    )
  }

  // Search, then sort (folders always come first)
  const query = search.trim().toLowerCase()
  const direction = sortOrder === 'asc' ? 1 : -1
  const visibleItems = drive
    .getChildren(parentId)
    .filter((item) => item.name.toLowerCase().includes(query))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1
      let result
      if (sortBy === 'size') result = a.size - b.size
      else if (sortBy === 'date') result = new Date(a.createdAt) - new Date(b.createdAt)
      else result = a.name.localeCompare(b.name)
      return result * direction
    })

  const closeModal = () => setModal(null)
  const modalItem = modal?.id ? drive.getItem(modal.id) : null

  const handleOpen = (item) => {
    if (item.type === 'folder') navigate(`/dashboard/folder/${item.id}`)
    else setModal({ type: 'preview', id: item.id })
  }

  const handleAction = (type, item) => setModal({ type, id: item.id })

  const handleUpload = (e) => {
    const files = e.target.files
    if (!files.length) return
    try {
      const count = drive.uploadFiles(files, parentId)
      toast.success(`${count} file${count > 1 ? 's' : ''} uploaded`)
    } catch (err) {
      toast.error(err.message)
    }
    e.target.value = '' // lets you pick the same file again later
  }

  return (
    <div>
      {/* Top bar: breadcrumbs and action buttons */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs path={drive.getPath(parentId)} />
        <div className="flex gap-2">
          <button
            onClick={() => setModal({ type: 'newFolder' })}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <FolderPlus size={16} /> New folder
          </button>
          <button
            onClick={() => fileInput.current.click()}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Upload size={16} /> Upload
          </button>
          <input ref={fileInput} type="file" multiple hidden onChange={handleUpload} />
        </div>
      </div>

      {/* Items or empty state */}
      {visibleItems.length > 0 ? (
        <FileGrid items={visibleItems} onOpen={handleOpen} onAction={handleAction} />
      ) : (
        <div className="flex flex-col items-center py-20 text-slate-400">
          <FolderOpen size={56} />
          <p className="mt-3 text-sm">
            {query ? 'No files or folders match your search' : 'This folder is empty'}
          </p>
        </div>
      )}

      {/* Modals */}
      {modal?.type === 'newFolder' && (
        <NameModal
          title="New folder"
          initialValue="Untitled folder"
          confirmLabel="Create"
          onClose={closeModal}
          onSubmit={(name) => {
            drive.createFolder(name, parentId)
            toast.success('Folder created')
            closeModal()
          }}
        />
      )}

      {modal?.type === 'rename' && modalItem && (
        <NameModal
          title="Rename"
          initialValue={modalItem.name}
          confirmLabel="Save"
          onClose={closeModal}
          onSubmit={(name) => {
            drive.renameItem(modalItem.id, name)
            toast.success('Renamed')
            closeModal()
          }}
        />
      )}

      {modal?.type === 'move' && modalItem && (
        <MoveModal
          item={modalItem}
          drive={drive}
          onClose={closeModal}
          onMove={(newParentId) => {
            drive.moveItem(modalItem.id, newParentId)
            toast.success('Moved')
            closeModal()
          }}
        />
      )}

      {modal?.type === 'delete' && modalItem && (
        <DeleteModal
          item={modalItem}
          onClose={closeModal}
          onConfirm={() => {
            drive.trashItem(modalItem.id)
            toast.success('Moved to trash')
            closeModal()
          }}
        />
      )}

      {modal?.type === 'share' && modalItem && (
        <ShareModal
          item={modalItem}
          onClose={closeModal}
          onCreate={() => drive.createShare(modalItem.id)}
          onRevoke={() => drive.revokeShare(modalItem.id)}
        />
      )}

      {modal?.type === 'preview' && modalItem && (
        <PreviewModal item={modalItem} onClose={closeModal} />
      )}
    </div>
  )
}