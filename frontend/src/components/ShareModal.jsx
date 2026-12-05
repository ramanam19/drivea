import { useState } from 'react'
import toast from 'react-hot-toast'
import { Copy, Link2 } from 'lucide-react'
import Modal from './Modal'

export default function ShareModal({ item, onCreate, onRevoke, onClose }) {
  const [busy, setBusy] = useState(false)
  const link = item.shareToken ? `${window.location.origin}/s/${item.shareToken}` : ''

  // Run a share action with a busy state and a readable error
  const run = async (action) => {
    setBusy(true)
    try {
      await action()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast.success('Link copied')
    } catch {
      toast.error('Could not copy the link')
    }
  }

  return (
    <Modal title={`Share "${item.name}"`} onClose={onClose}>
      {item.shareToken ? (
        <>
          <p className="mb-2 text-sm text-slate-600">Anyone with this link can view it.</p>
          <div className="flex gap-2">
            <input
              readOnly
              aria-label="Share link"
              value={link}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
            />
            <button
              onClick={copy}
              className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Copy size={16} /> Copy
            </button>
          </div>
          <button
            onClick={() => run(onRevoke)}
            disabled={busy}
            className="mt-4 text-sm font-medium text-red-600 hover:underline disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Working...' : 'Stop sharing'}
          </button>
          <p className="mt-3 text-xs text-slate-400">
            The page for this link is built in Phase 9.
          </p>
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            Create a public link so people outside Drivea can view this{' '}
            {item.type === 'folder' ? 'folder' : 'file'}.
          </p>
          <button
            onClick={() => run(onCreate)}
            disabled={busy}
            className="mt-4 flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Link2 size={16} /> {busy ? 'Creating...' : 'Create link'}
          </button>
        </>
      )}
    </Modal>
  )
}