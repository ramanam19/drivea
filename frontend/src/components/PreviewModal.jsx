import { useEffect, useState } from 'react'
import { Download, ExternalLink } from 'lucide-react'
import Modal from './Modal'
import Spinner from './Spinner'
import api, { getErrorMessage } from '../lib/api'
import { getFileKind, formatBytes } from '../utils/format'

// 1. Accept an optional endpoint
export default function PreviewModal({ item, onClose, urlEndpoint }) {
  const kind = getFileKind(item)
  const previewable = kind !== 'other'
  // 2. Use it, or fall back to the owner's endpoint
  const endpoint = urlEndpoint ?? `/files/${item.id}/url`
  const [state, setState] = useState({ status: 'loading', url: '', message: '' })

  // Ask the server for a temporary link to this file
   useEffect(() => {
    let cancelled = false
    api
      // 3. Request that endpoint
      .get(endpoint, { params: { download: !previewable } })
      .then(({ data }) => {
        if (!cancelled) setState({ status: 'ready', url: data.url, message: '' })
      })
      .catch((err) => {
        if (!cancelled) {
          setState({ status: 'error', url: '', message: getErrorMessage(err) })
        }
      })
    return () => {
      cancelled = true
    }
  }, [endpoint, previewable])
  
  let content
  if (state.status === 'loading') {
    content = <Spinner label="Getting your file..." />
  } else if (state.status === 'error') {
    content = <p className="py-10 text-center text-sm text-red-600">{state.message}</p>
  } else if (kind === 'image') {
    content = (
      <img src={state.url} alt={item.name} className="mx-auto max-h-[70vh] rounded-lg" />
    )
  } else if (kind === 'video') {
    content = (
      <video src={state.url} controls className="mx-auto max-h-[70vh] w-full rounded-lg" />
    )
  } else if (kind === 'audio') {
    content = <audio src={state.url} controls className="w-full" />
  } else if (kind === 'pdf') {
    content = (
      <iframe src={state.url} title={item.name} className="h-[70vh] w-full rounded-lg" />
    )
  } else {
    content = (
      <div className="py-10 text-center">
        <p className="text-sm text-slate-500">No preview is available for this file type.</p>
        <a
          href={state.url}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Download size={16} /> Download
        </a>
      </div>
    )
  }

  return (
    <Modal title={item.name} onClose={onClose} wide>
      {content}
      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
        <span>{formatBytes(item.size)}</span>
        {previewable && state.status === 'ready' && (
          <a
            href={state.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-blue-600 hover:underline"
          >
            Open in new tab <ExternalLink size={12} />
          </a>
        )}
      </div>
    </Modal>
  )
}