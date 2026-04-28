# VoteMatrix

VoteMatrix is a Tamil Nadu 2026 assembly election dashboard with:

- A Next.js frontend for predictions, zone filters, search, and confidence chips
- An Express API for reading election records
- Admin upload support (`.xlsx`, `.xls`, `.csv`) to replace records in bulk
- MongoDB primary storage with file fallback to `data/elections.json`

## Tech Stack

- Next.js 16 + React 19 + TypeScript
- Tailwind CSS 4
- Express 5 + Mongoose
- Multer + `xlsx` for admin uploads

## Project Structure

- `src/app/page.tsx` - Public VoteMatrix dashboard
- `src/app/admin/page.tsx` - Admin upload UI (guarded by env flags/token)
- `server/index.mjs` - API server and upload parsing logic
- `data/elections.json` - File-based fallback dataset
- `prisma/` + `src/generated/prisma/` - Prisma config/generated client (currently not used by runtime API)

## Environment Variables

Create or update `.env` with:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/vote_matrix
PORT=4000
ADMIN_TOKEN=change-this-admin-token
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
NEXT_PUBLIC_IS_ADMIN=false
NEXT_PUBLIC_ADMIN_TOKEN=
```

Notes:

- If MongoDB is unavailable at startup, the API automatically falls back to `data/elections.json`.
- `NEXT_PUBLIC_IS_ADMIN=true` enables the admin page UI.
- `NEXT_PUBLIC_ADMIN_TOKEN` must match `ADMIN_TOKEN` to upload files from the admin page.

## Install

```bash
npm install
```

## Run Locally

Run frontend and API in separate terminals:

```bash
# Terminal 1 - Next.js frontend
npm run dev
```

```bash
# Terminal 2 - Express API
npm run server
```

Default URLs:

- Frontend: http://localhost:3000
- API: http://localhost:4000
- Health check: http://localhost:4000/api/health

## Available Scripts

- `npm run dev` - Start Next.js dev server
- `npm run server` - Start Express API server
- `npm run build` - Build Next.js app
- `npm run start` - Run Next.js production server
- `npm run lint` - Run ESLint

## API Endpoints

- `GET /api/elections` - Returns all election records
- `GET /api/health` - Returns API health and active storage mode (`mongo` or `file`)
- `POST /api/admin/upload` - Admin-only upload endpoint (requires `x-admin-token` header)

## Upload File Format

The upload parser supports flexible column names and maps common aliases.

Recommended columns:

- `constituency`
- `zone`
- `confidence`
- `winner_party`
- `summary`
- `candidate1_name`, `candidate1_party`, `candidate1_vote_share`
- `candidate2_name`, `candidate2_party`, `candidate2_vote_share`
- `candidate3_name`, `candidate3_party`, `candidate3_vote_share`

If candidate columns are missing, the server creates a fallback candidate row automatically.

## Admin Usage

1. Set `NEXT_PUBLIC_IS_ADMIN=true` and provide matching admin tokens.
2. Open `http://localhost:3000/admin`.
3. Upload `.xlsx`, `.xls`, or `.csv`.
4. The API validates and replaces existing records in the active storage backend.

## Storage Behavior

- **MongoDB mode:** writes to `ElectionRecord` collection
- **File mode fallback:** writes to `data/elections.json`

You can verify active mode from `GET /api/health`.
