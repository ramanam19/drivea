import { useEffect, useRef, useState } from 'react'
import api, { unwrap } from '../lib/api'
import { useApp } from '../context/AppContext'

const fetchItems = async () => {
  const { data } = await api.get('/drive')
  return data.items
}

// "/folders/<id>" or "/files/<id>"
const pathFor = (item) => (item.type === 'folder' ? `/folders/${item.id}` : `/files/${item.id}`)

export default function useDrive() {
  const { refreshUser } = useApp()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Counts local changes. A refresh that overlapped a change is thrown away and redone.
  const version = useRef(0)
  const bump = () => {
    version.current += 1
  }

  // Quietly update the storage meter from the server
  const updateUsage = () => {
    refreshUser().catch(() => {})
  }

  // Load everything the user owns when the drive first appears
  useEffect(() => {
    let cancelled = false
    unwrap(fetchItems)
      .then((list) => {
        if (!cancelled) setItems(list)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Reload from the server (after trash, restore and delete, which can touch many items)
  const refresh = async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const seen = version.current
      const list = await unwrap(fetchItems)
      if (seen === version.current) {
        setItems(list)
        return
      }
      // A change finished while we were loading, so this list may be out of date. Retry.
    }
    setItems(await unwrap(fetchItems))
  }

  // ---------- Reading (works on the list we already have) ----------
  const getItem = (id) => items.find((i) => i.id === id)

  const getChildren = (parentId) =>
    items.filter((i) => i.parentId === parentId && !i.trashed)

  const getPath = (folderId) => {
    const path = []
    let current = getItem(folderId)
    while (current) {
      path.unshift(current)
      current = getItem(current.parentId)
    }
    return path
  }

  const getDescendantIds = (id) =>
    items
      .filter((i) => i.parentId === id)
      .flatMap((child) => [child.id, ...getDescendantIds(child.id)])

  // ---------- Changing (each one asks the server first) ----------
  const createFolder = async (name, parentId) => {
    const { data } = await unwrap(() => api.post('/folders', { name, parentId }))
    bump()
    setItems((prev) => [...prev, data.item])
  }

  const uploadFiles = async (fileList, parentId) => {
    const form = new FormData()
    if (parentId) form.append('parentId', parentId)
    Array.from(fileList).forEach((file) => form.append('files', file))

    const { data } = await unwrap(() => api.post('/files/upload', form))
    bump()
    setItems((prev) => [...prev, ...data.items])
    updateUsage()
    return data.items.length
  }

  const renameItem = async (id, name) => {
    const item = getItem(id)
    const { data } = await unwrap(() => api.patch(pathFor(item), { name }))
    bump()
    setItems((prev) => prev.map((i) => (i.id === id ? data.item : i)))
  }

  const moveItem = async (id, newParentId) => {
    const item = getItem(id)
    const { data } = await unwrap(() => api.patch(pathFor(item), { parentId: newParentId }))
    bump()
    setItems((prev) => prev.map((i) => (i.id === id ? data.item : i)))
  }

  // "Delete" = move to trash (the server also trashes everything inside a folder)
  const trashItem = async (id) => {
    const item = getItem(id)
    await unwrap(() => api.delete(pathFor(item)))
    bump()
    await refresh()
  }

  const restoreItem = async (id) => {
    const item = getItem(id)
    await unwrap(() => api.post(`${pathFor(item)}/restore`))
    bump()
    await refresh()
  }

  const deleteForever = async (id) => {
    const item = getItem(id)
    await unwrap(() => api.delete(`${pathFor(item)}/permanent`))
    bump()
    await refresh()
    updateUsage()
  }

  const emptyTrash = async () => {
    const { data } = await unwrap(() => api.delete('/trash'))
    bump()
    await refresh()
    updateUsage()
    return data.deleted
  }

  const createShare = async (id) => {
    const item = getItem(id)
    const { data } = await unwrap(() => api.post('/shares', { type: item.type, id }))
    bump()
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, shareToken: data.share.token } : i))
    )
  }

  // The Shared Links page passes the token from its own row, because the
  // drive list may be older than a link created in another tab
  const revokeShare = async (id, token) => {
    const shareToken = token ?? getItem(id)?.shareToken
    if (!shareToken) throw new Error('This item has no active link')

    await unwrap(() => api.delete(`/shares/${shareToken}`))
    bump()
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, shareToken: null } : i)))
  }

  return {
    items,
    loading,
    error,
    refresh,
    getItem,
    getChildren,
    getPath,
    getDescendantIds,
    createFolder,
    uploadFiles,
    renameItem,
    moveItem,
    trashItem,
    restoreItem,
    deleteForever,
    emptyTrash,
    createShare,
    revokeShare,
  }
}