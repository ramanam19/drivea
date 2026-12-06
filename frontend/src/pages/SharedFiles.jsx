import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Copy, ExternalLink, Folder, Link2, Link2Off } from 'lucide-react'
import api, { unwrap } from '../lib/api'
import Spinner from '../components/Spinner'
import { kindIcon } from '../utils/icons'
import { formatBytes, formatDate, getFileKind } from '../utils/format'

export default function SharedFiles() {
  const { search, drive } = useOutletContext()
  const [state, setState] = useState({ status: 'loading', shares: [], message: '' })
  const [busyToken, setBusyToken] = useState(null)

  // The view counts only exist on the server, so ask for the list
  useEffect(() => {
    let cancelled = false
    unwrap(() => api.get('/shares'))
      .then(({ data }) => {
        if (!cancelled) setState({ status: 'ready', shares: data.shares, message: '' })
      })
      .catch((err) => {
        if (!cancelled) setState({ status: 'error', shares: [], message: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (state.status === 'loading' || drive.loading) return <Spinner label="Loading your links..." />

  if (state.status === 'error') {
    return <p className="py-20 text-center text-sm text-red-600">{state.message}</p>
  }

  const linkFor = (share) => `${window.location.origin}/s/${share.token}`

  const copy = async (share) => {
    try {
      await navigator.clipboard.writeText(linkFor(share))
      toast.success('Link copied')
    } catch {
      toast.error('Could not copy the link')
    }
  }

  const handleRevoke = async (share) => {
    setBusyToken(share.token)
    try {
      await drive.revokeShare(share.itemId, share.token) // also clears the link in the drive list
      setState((current) => ({
        ...current,
        shares: current.shares.filter((s) => s.token !== share.token),
      }))
      toast.success('Link revoked')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyToken(null)
    }
  }

  const query = search.trim().toLowerCase()
  const visible = state.shares.filter((share) => share.name.toLowerCase().includes(query))

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Shared Links</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">
        Anyone with a link can view the item, without logging in.
      </p>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-slate-400">
          <Link2 size={56} />
          <p className="mt-3 text-sm">
            {query ? 'No shared items match your search' : "You haven't shared anything yet"}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {visible.map((share) => {
            const isFolder = share.itemType === 'folder'
            const Icon = isFolder ? Folder : kindIcon[getFileKind(share)]
            return (
              <li key={share.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <Icon
                  size={22}
                  className={`shrink-0 ${isFolder ? 'text-amber-400' : 'text-blue-500'}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{share.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {share.views} {share.views === 1 ? 'view' : 'views'} · Shared{' '}
                    {formatDate(share.createdAt)}
                    {!isFolder && ` · ${formatBytes(share.size)}`}
                  </p>
                </div>
                <button
                  onClick={() => copy(share)}
                  className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
                >
                  <Copy size={14} /> Copy link
                </button>
                <a
                  href={linkFor(share)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open the link for ${share.name}`}
                  title="Open link"
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                >
                  <ExternalLink size={18} />
                </a>
                <button
                  onClick={() => handleRevoke(share)}
                  disabled={busyToken === share.token}
                  aria-label={`Stop sharing ${share.name}`}
                  title="Stop sharing"
                  className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <Link2Off size={18} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}