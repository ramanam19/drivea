import { Download } from 'lucide-react'
import Modal from './Modal'
import { getFileKind, formatBytes } from '../utils/format'

export default function PreviewModal({ item, onClose }) {
  const kind = getFileKind(item)

  let content
  if (!item.url) {
    content = (
      <p className="py-10 text-center text-sm text-slate-500">
        This is a demo file with no content. Upload a real file to try previews.
      </p>
    )
  } else if (kind === 'image') {
    content = <img src={item.url} alt={item.name} className="mx-auto max-h-[70vh] rounded-lg" />
  } else if (kind === 'video') {
    content = <video src={item.url} controls className="mx-auto max-h-[70vh] w-full rounded-lg" />
  } else if (kind === 'audio') {
    content = <audio src={item.url} controls className="w-full" />
  } else if (kind === 'pdf') {
    content = <iframe src={item.url} title={item.name} className="h-[70vh] w-full rounded-lg" />
  } else {
    content = (
      <div className="py-10 text-center">
        <p className="text-sm text-slate-500">No preview is available for this file type.</p>
        <a
          href={item.url}
          download={item.name}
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
      <p className="mt-3 text-xs text-slate-400">{formatBytes(item.size)}</p>
    </Modal>
  )
}