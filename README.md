# Drivea

A cloud storage app in the style of Google Drive: upload files, organize them in
folders, preview them in the browser, share them with public links, and recover
deleted items from the trash.

## Features

- Register and log in (JWT in an HTTP-only cookie)
- Nested folders with breadcrumb navigation
- Upload multiple files; 1 GB storage per user with a live usage meter
- Search, sort, rename and move files and folders
- In-browser preview for images, video, audio and PDFs; download for everything else
- Public share links (`/s/:token`) for files and folders, with view counts and revoke
- Trash with restore, delete forever and empty trash

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React (Vite), Tailwind CSS, React Router, Axios, Lucide, React Hot Toast |
| Backend | Node.js, Express, Multer, bcryptjs, jsonwebtoken |
| Database | Neon Postgres (`@neondatabase/serverless`) |
| File storage | Neon Object Storage (S3-compatible, via the AWS SDK) |

## Project structure

```
drivea/
  frontend/   React app
  backend/    Express API
    config/       database, storage and table setup
    controllers/  request handlers
    middleware/   auth, uploads, same-origin check
    routes/       URL to controller mapping
    utils/        shared helpers
```

## Getting started

### Prerequisites

- Node.js 20 or newer
- A [Neon](https://neon.com) project with **Object Storage** enabled, a private
  bucket, and a storage credential (check Neon's docs for the regions that
  support Object Storage)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env     # on Windows: copy .env.example .env
```

Fill in `backend/.env`:

| Variable | Description |
|---|---|
| `PORT` | API port (default `5000`) |
| `DATABASE_URL` | Neon Postgres connection string |
| `JWT_SECRET` | Random string, at least 32 characters |
| `CLIENT_URL` | Frontend address, for example `http://localhost:5173` |
| `NODE_ENV` | `development` or `production` |
| `S3_BUCKET` | Name of your Neon bucket |
| `AWS_ENDPOINT_URL_S3` | Storage endpoint from the Neon Console |
| `AWS_REGION` | Storage region |
| `AWS_ACCESS_KEY_ID` | Storage credential ID |
| `AWS_SECRET_ACCESS_KEY` | Storage credential secret |
| `TRUST_PROXY` | Set to `1` only when deployed behind a hosting proxy |

Generate a secret with:

```bash
node -p "require('crypto').randomBytes(48).toString('hex')"
```

Then start the API (it creates the database tables on first run):

```bash
npm run dev
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env     # on Windows: copy .env.example .env
npm run dev
```

`frontend/.env` needs one variable: `VITE_API_URL=http://localhost:5000/api`.

Open http://localhost:5173. Use `localhost` consistently (not `127.0.0.1`),
because the login cookie and the CORS setting depend on the host name.

## API overview

| Method and path | Purpose |
|---|---|
| `POST /api/auth/register`, `/login`, `/logout` | Accounts |
| `GET /api/auth/me` | Current user and storage usage |
| `GET /api/drive` | Everything the user owns |
| `POST /api/folders`, `PATCH /api/folders/:id` | Create, rename, move |
| `POST /api/files/upload` | Upload (multipart, field name `files`) |
| `PATCH /api/files/:id` | Rename, move |
| `GET /api/files/:id/url` | Temporary preview or download link |
| `DELETE /api/files/:id`, `/api/folders/:id` | Move to trash |
| `POST .../:id/restore`, `DELETE .../:id/permanent` | Restore, delete forever |
| `DELETE /api/trash` | Empty trash |
| `POST/GET /api/shares`, `DELETE /api/shares/:token` | Manage share links |
| `GET /api/public/:token` | Public view of a shared item (no login) |

## Security notes

- Passwords are hashed with bcrypt, and the session token lives in an HTTP-only cookie.
- Files are stored in a private bucket. Downloads use signed links that expire after 5 minutes.
- Writes from other websites are rejected (origin check), and uploads are limited in size, count and shape.
- Public links are unguessable 128-bit tokens, and a link can only reach its own shared folder.
- Login, registration and public links are rate limited, and responses carry hardening headers (helmet).

## Known limitations

- Two requests from the same user at the same instant can create two items with the same name, or interleave folder moves. Fixing this needs interactive database transactions, which Neon's HTTP driver does not provide.
- If the server crashes in the middle of an upload or a permanent delete, some stored bytes or reserved quota may be left behind. A cleanup job is not implemented yet.
- A signed download link that was already issued keeps working for up to 5 minutes after a share is revoked.
- Uploads pass through server memory (up to 10 files of 50 MB each per request).

## Scripts

| Where | Command | What it does |
|---|---|---|
| `backend` | `npm run dev` | API with auto-restart |
| `backend` | `npm start` | API without auto-restart |
| `frontend` | `npm run dev` | Dev server |
| `frontend` | `npm run lint` | ESLint |
| `frontend` | `npm run build` | Production build |

## Live demo

**https://drivea-bgjg.onrender.com**

[![Live demo](https://img.shields.io/badge/live-demo-2563eb)](https://drivea-bgjg.onrender.com)

The app runs on a free instance, which sleeps when idle, so the first load
can take up to a minute. It is a public demo: please don't upload sensitive files.
