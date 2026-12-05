import sql from './db.js'

export async function initDb() {
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      storage_used BIGINT NOT NULL DEFAULT 0,
      storage_limit BIGINT NOT NULL DEFAULT 1073741824,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`

  await sql`
    CREATE TABLE IF NOT EXISTS folders (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      parent_id UUID REFERENCES folders(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      is_trashed BOOLEAN NOT NULL DEFAULT false,
      trashed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`

  await sql`
    CREATE TABLE IF NOT EXISTS files (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      folder_id UUID REFERENCES folders(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      size BIGINT NOT NULL DEFAULT 0,
      mime_type TEXT,
      storage_key TEXT NOT NULL,
      is_trashed BOOLEAN NOT NULL DEFAULT false,
      trashed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`

  await sql`
    CREATE TABLE IF NOT EXISTS share_links (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT UNIQUE NOT NULL,
      file_id UUID REFERENCES files(id) ON DELETE CASCADE,
      folder_id UUID REFERENCES folders(id) ON DELETE CASCADE,
      views INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CHECK ((file_id IS NOT NULL)::int + (folder_id IS NOT NULL)::int = 1)
    )`

  await sql`CREATE INDEX IF NOT EXISTS idx_folders_user_parent ON folders(user_id, parent_id)`
  await sql`CREATE INDEX IF NOT EXISTS idx_files_user_folder ON files(user_id, folder_id)`

  await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_share_file ON share_links(file_id) WHERE file_id IS NOT NULL`
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_share_folder ON share_links(folder_id) WHERE folder_id IS NOT NULL`
  
  console.log('Database ready')
}