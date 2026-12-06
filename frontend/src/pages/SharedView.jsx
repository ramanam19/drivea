import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ChevronRight, Cloud, Download, Eye, Folder } from 'lucide-react'
import api, { downloadFrom, getErrorMessage } from '../lib/api'
import Spinner from '../components/Spinner'
import PreviewModal from '../components/PreviewModal'
import { kindIcon } from '../utils/icons'
import { formatBytes, formatDate, getFileKind } from '../utils/format'

export default function SharedView() {
  const { token } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const folderId = searchParams.get('folder')

  // "key" remembers which page this data belongs to
  const [state, setState] = useState({ key: null, status: 'loading', data: null, message: '' })
  const [preview, setPreview] = useState(null) // the file being previewed

  const key = `${token}|${folderId ?? ''}`
  const loading = state.key !== key

  useEffect(() => {
    let cancelled = false
    api
      .get(`/public/${token}`, { params: folderId ? { folder: folderId } : {} })
      .then(({ data }) => {
        if (!cancelled) setState({ key, status: 'ready', data, message: '' })
      })
      .catch((err) => {
        if (!cancelled) {
          setState({ key, status: 'error', data: null, message: getErrorMessage(err) })
        }
      })
    return () => {
      cancelled = true
    }
  }, [token, folderId, key])

  const filePath = (file) => `/public/${token}/files/${file.id}/url`

  const handleDownload = async (file) => {
    try {
      await downloadFrom(filePath(file))
    } catch (err) {
      toast.error(err.message)
    }
  }

  let content
  if (loading) {
    content = <Spinner />
  } else if (state.status === 'error') {
    content = (
      <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
        <p className="text-slate-700">{state.message}</p>
        <Link to="/" className="mt-4 inline-block text-sm text-blue-600 hover:underline">
          Go to Drivea
        </Link>
      </div>
    )
  } else if (state.data.type === 'file') {
    // ----- A single shared file -----
    const file = state.data.file
    const kind = getFileKind(file)
    const Icon = kindIcon[kind]
    content = (
      <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
        <Icon size={56} className="mx-auto text-blue-500" />
        <h1 className="mt-4 break-words text-xl font-bold text-slate-900">{file.name}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {formatBytes(file.size)} · {formatDate(file.createdAt)}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {kind !== 'other' && (
            <button
              onClick={() => setPreview(file)}
              className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <Eye size={16} /> Preview
            </button>
          )}
          <button
            onClick={() => handleDownload(file)}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Download size={16} /> Download
          </button>
        </div>
      </div>
    )
  } else {
    // ----- A shared folder -----
    const { path, folders, files } = state.data
    const rootId = path[0].id
    const openFolder = (id) => setSearchParams(id === rootId ? {} : { folder: id })

    content = (
      <>
        <nav className="mb-4 flex flex-wrap items-center gap-1 text-sm">
          {path.map((folder, index) => {
            const isLast = index === path.length - 1
            return (
              <span key={folder.id} className="flex items-center gap-1">
                {index > 0 && <ChevronRight size={16} className="text-slate-400" />}
                {isLast ? (
                  <span className="text-xl font-bold text-slate-900">{folder.name}</span>
                ) : (
                  <button
                    onClick={() => openFolder(folder.id)}
                    className="text-slate-500 hover:text-blue-600"
                  >
                    {folder.name}
                  </button>
                )}
              </span>
            )
          })}
        </nav>

        {folders.length + files.length === 0 ? (
          <p className="rounded-xl bg-white py-16 text-center text-sm text-slate-400">
            This folder is empty
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {folders.map((folder) => (
              <li key={folder.id}>
                <button
                  onClick={() => openFolder(folder.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50"
                >
                  <Folder size={22} className="shrink-0 text-amber-400" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">
                    {folder.name}
                  </span>
                  <span className="hidden text-xs text-slate-400 sm:block">
                    {formatDate(folder.createdAt)}
                  </span>
                </button>
              </li>
            ))}

            {files.map((file) => {
              const kind = getFileKind(file)
              const Icon = kindIcon[kind]
              return (
                <li key={file.id} className="flex items-center gap-3 px-4 py-3">
                  <Icon size={22} className="shrink-0 text-blue-500" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">
                    {file.name}
                  </span>
                  <span className="hidden text-xs text-slate-400 sm:block">
                    {formatBytes(file.size)} · {formatDate(file.createdAt)}
                  </span>
                  {kind !== 'other' && (
                    <button
                      onClick={() => setPreview(file)}
                      aria-label={`Preview ${file.name}`}
                      title="Preview"
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                    >
                      <Eye size={18} />
                    </button>
                  )}
                  <button
                    onClick={() => handleDownload(file)}
                    aria-label={`Download ${file.name}`}
                    title="Download"
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                  >
                    <Download size={18} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Cloud size={18} />
            </span>
            <span className="text-lg font-bold text-slate-900">Drivea</span>
          </Link>
          <Link to="/login" className="text-sm font-medium text-blue-600 hover:underline">
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">{content}</main>

      {preview && (
        <PreviewModal
          item={preview}
          urlEndpoint={filePath(preview)}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  )
}