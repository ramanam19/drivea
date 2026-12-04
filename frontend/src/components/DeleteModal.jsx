import Modal from './Modal'

export default function DeleteModal({ item, onConfirm, onClose }) {
  return (
    <Modal title="Move to trash?" onClose={onClose}>
      <p className="text-sm text-slate-600">
        <span className="font-medium text-slate-900">{item.name}</span> will be moved to
        the trash{item.type === 'folder' ? ', along with everything inside it' : ''}. Any
        share link for it will stop working.
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button
          onClick={onClose}
          className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
        >
          Move to trash
        </button>
      </div>
    </Modal>
  )
}