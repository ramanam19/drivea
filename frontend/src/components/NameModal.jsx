import { useState } from 'react'
import toast from 'react-hot-toast'
import Modal from './Modal'

export default function NameModal({ title, initialValue = '', confirmLabel, onSubmit, onClose }) {
  const [name, setName] = useState(initialValue)
  const [busy, setBusy] = useState(false)
  // A dialog can't be dismissed while its request is running
  const close = busy ? () => {} : onClose

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await onSubmit(name.trim())
    } catch (err) {
      toast.error(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <input
          autoFocus
          aria-label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onFocus={(e) => e.target.select()}
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
        />
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={close}
            disabled={busy}
            className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}