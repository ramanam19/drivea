import { useState } from 'react'
import toast from 'react-hot-toast'
import Modal from './Modal'

export default function ConfirmModal({
  title,
  message,
  confirmLabel,
  busyLabel = 'Working...',
  onConfirm,
  onClose,
}) {
  const [busy, setBusy] = useState(false)
  // A dialog can't be dismissed while its request is running
  const close = busy ? () => {} : onClose
  
  const handleConfirm = async () => {
    setBusy(true)
    try {
      await onConfirm()
    } catch (err) {
      toast.error(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm text-slate-600">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button
          onClick={close}
          disabled={busy}
          className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          onClick={handleConfirm}
          disabled={busy}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? busyLabel : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}