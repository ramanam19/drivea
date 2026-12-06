import { useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FolderPlus, Upload, FolderOpen } from 'lucide-react'
import Breadcrumbs from '../components/Breadcrumbs'
import FileGrid from '../components/FileGrid'
import NameModal from '../components/NameModal'
import ConfirmModal from '../components/ConfirmModal'
import MoveModal from '../components/MoveModal'
import ShareModal from '../components/ShareModal'
import PreviewModal from '../components/PreviewModal'
import Spinner from '../components/Spinner'
import { MAX_FILE_SIZE, MAX_FILES, formatBytes } from '../utils/format'

export default function Dashboard() {
  const { search, sortBy, sortOrder, drive } = useOutletContext()
  const { folderId } = useParams()
  const navigate = useNavigate()
  const fileInput = useRef(null)
  const [modal, setModal] = useState(null) // { type, id } or null
  const [uploading, setUploading] = useState(false)

  if (drive.loading) return <Spinner label="Loading your files..." />

  if (drive.error) {
    return (
      <div className="py-20 text-center">
        <p className="text-red-600">{drive.error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Try again
        </button>
      </div>
    )
  }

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

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files)
    e.target.value = '' // lets you pick the same file again later
    if (files.length === 0) return

    // Check the limits here first, so we don't send a huge file for nothing
    if (files.length > MAX_FILES) {
      return toast.error(`You can upload up to ${MAX_FILES} files at a time`)
    }
    const tooBig = files.find((file) => file.size > MAX_FILE_SIZE)
    if (tooBig) {
      return toast.error(`"${tooBig.name}" is larger than ${formatBytes(MAX_FILE_SIZE)}`)
    }

    setUploading(true)
    try {
      const count = await drive.uploadFiles(files, parentId)
      toast.success(`${count} file${count > 1 ? 's' : ''} uploaded`)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setUploading(false)
    }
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
            disabled={uploading}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Upload size={16} /> {uploading ? 'Uploading...' : 'Upload'}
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
          onSubmit={async (name) => {
            await drive.createFolder(name, parentId)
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
          onSubmit={async (name) => {
            await drive.renameItem(modalItem.id, name)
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
          onMove={async (newParentId) => {
            await drive.moveItem(modalItem.id, newParentId)
            toast.success('Moved')
            closeModal()
          }}
        />
      )}

      {modal?.type === 'delete' && modalItem && (
        <ConfirmModal
          title="Move to trash?"
          message={
            <>
              <span className="font-medium text-slate-900">{modalItem.name}</span> will be
              moved to the trash{modalItem.type === 'folder' ? ', along with everything inside it' : ''}.
              Any share link for it will stop working.
            </>
          }
          confirmLabel="Move to trash"
          busyLabel="Moving..."
          onClose={closeModal}
          onConfirm={async () => {
            await drive.trashItem(modalItem.id)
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