import { useEffect, useMemo, useRef, useState } from "react";

export const STORAGE_LIMIT = 1024 * 1024 * 1024; // 1 GB

const makeItem = (fields) => ({
  id: crypto.randomUUID(),
  type: "file", // 'file' | 'folder'
  name: "",
  parentId: null, // null = top level ("My Drive")
  size: 0,
  mimeType: "",
  url: null, // temporary browser URL for uploaded files
  shareToken: null,
  trashed: false,
  createdAt: new Date().toISOString(),
  ...fields,
});

// Demo data so the screen isn't empty
const seed = [
  makeItem({
    id: "f1",
    type: "folder",
    name: "Documents",
    createdAt: "2026-10-01T10:00:00Z",
  }),
  makeItem({
    id: "f2",
    type: "folder",
    name: "Photos",
    createdAt: "2026-10-05T10:00:00Z",
  }),
  makeItem({
    id: "f3",
    type: "folder",
    name: "Work",
    parentId: "f1",
    createdAt: "2026-10-07T10:00:00Z",
  }),
  makeItem({
    id: "a1",
    name: "resume.pdf",
    parentId: "f1",
    size: 245000,
    mimeType: "application/pdf",
    createdAt: "2026-10-10T10:00:00Z",
  }),
  makeItem({
    id: "a2",
    name: "notes.txt",
    size: 1200,
    mimeType: "text/plain",
    createdAt: "2026-10-12T10:00:00Z",
  }),
];

export default function useDrive() {
  const [items, setItems] = useState(seed);

  // Free the temporary file URLs when the drive goes away
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(
    () => () => {
      itemsRef.current.forEach((i) => i.url && URL.revokeObjectURL(i.url));
    },
    [],
  );

  // Total bytes used (recalculated only when items change)
  const usedBytes = useMemo(
    () => items.reduce((sum, i) => sum + i.size, 0),
    [items],
  );

  // ---------- Reading ----------
  const getItem = (id) => items.find((i) => i.id === id);

  const getChildren = (parentId) =>
    items.filter((i) => i.parentId === parentId && !i.trashed);

  // Folders from the top down to this one, for breadcrumbs
  const getPath = (folderId) => {
    const path = [];
    let current = getItem(folderId);
    while (current) {
      path.unshift(current);
      current = getItem(current.parentId);
    }
    return path;
  };

  const getDescendantIds = (id) =>
    items
      .filter((i) => i.parentId === id)
      .flatMap((child) => [child.id, ...getDescendantIds(child.id)]);

  // Throws an error if the name is empty or already used in that folder
  const assertNameFree = (name, parentId, ignoreId = null) => {
    if (!name) throw new Error("Name cannot be empty");
    const taken = items.some(
      (i) =>
        i.parentId === parentId &&
        !i.trashed &&
        i.id !== ignoreId &&
        i.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) throw new Error(`"${name}" already exists in this folder`);
  };

  // ---------- Changing ----------
  const createFolder = (name, parentId) => {
    assertNameFree(name, parentId);
    setItems((prev) => [...prev, makeItem({ type: "folder", name, parentId })]);
  };

  const uploadFiles = (fileList, parentId) => {
    const files = Array.from(fileList);
    const seen = new Set();
    files.forEach((f) => {
      assertNameFree(f.name, parentId); // clashes with an existing item
      const key = f.name.toLowerCase();
      if (seen.has(key)) throw new Error(`"${f.name}" was selected twice`);
      seen.add(key); // clashes within this same selection
    });
    const total = files.reduce((sum, f) => sum + f.size, 0);
    if (usedBytes + total > STORAGE_LIMIT) {
      throw new Error("Not enough storage space");
    }
    const newItems = files.map((f) =>
      makeItem({
        name: f.name,
        parentId,
        size: f.size,
        mimeType: f.type,
        url: URL.createObjectURL(f),
      }),
    );
    setItems((prev) => [...prev, ...newItems]);
    return newItems.length;
  };

  const renameItem = (id, name) => {
    const item = getItem(id);
    assertNameFree(name, item.parentId, id);
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, name } : i)));
  };

  const moveItem = (id, newParentId) => {
    const item = getItem(id);
    if (newParentId === id || getDescendantIds(id).includes(newParentId)) {
      throw new Error("You can't move a folder into itself");
    }
    assertNameFree(item.name, newParentId, id);
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, parentId: newParentId } : i)),
    );
  };

  // "Delete" = move to trash. Everything inside a folder goes too,
  // and all share links for those items are revoked.
  const trashItem = (id) => {
    const affected = new Set([id, ...getDescendantIds(id)]);
    setItems((prev) =>
      prev.map((i) =>
        affected.has(i.id) ? { ...i, trashed: true, shareToken: null } : i,
      ),
    );
  };

  const createShare = (id) => {
    const token = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, shareToken: token } : i)),
    );
  };

  const revokeShare = (id) => {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, shareToken: null } : i)),
    );
  };

  return {
    items,
    usedBytes,
    getItem,
    getChildren,
    getPath,
    getDescendantIds,
    createFolder,
    uploadFiles,
    renameItem,
    moveItem,
    trashItem,
    createShare,
    revokeShare,
  };
}
