# FindBack — Campus Lost & Found

A full-stack MERN lost-and-found web application with explainable match scoring, BFS campus zone-graph distance calculation, status-aware claim verification, and privacy-first contact handling.

## Features

- **Smart Match Scoring (0–100)** — Ranks opposite-type `OPEN` items in the same category across four weighted signals:
  - **Color (`30` pts):** Exact normalized match (`30`), same color family via alias map (`22`, e.g., `navy` ↔ `blue`, `charcoal` ↔ `black`), or mismatch (`0`).
  - **Zone Proximity (`30` pts):** Shortest path in hops computed via Breadth-First Search (BFS) over an undirected campus adjacency graph (`0` hops = `30`, `1` = `22`, `2` = `14`, `3` = `6`, `4+` or unreachable = `0`).
  - **Time Proximity (`20` pts):** Compares `occurredAt` timestamps (`<= 6h` = `20`, `<= 24h` = `15`, `<= 72h` = `10`, `<= 7d` = `4`, older/invalid = `0`).
  - **Keyword Overlap (`20` pts):** Jaccard similarity over `title` and `description` tokens after punctuation and stop-word filtering.
- **Interactive Campus Zone Graph** — 9 zones (`main-gate`, `lobby`, `library`, `cafeteria`, `lab-block`, `auditorium`, `parking`, plus a disconnected `annex-gate` ↔ `annex-office` pair to verify unreachable-zone handling).
- **Atomic Claim Workflow** — Items move through `OPEN` → `CLAIMED` → `RETURNED`. Approving a claim atomically locks the `OPEN` item first (rolling back on failure), rejects rival `PENDING` claims, and is further guarded by a named MongoDB partial unique index (`unique_approved_claim_per_item`).
- **Contact Privacy** — `reporterContact` and `claimantContact` use `select: false` in Mongoose and explicit response sanitization on creation, so public API responses exclude contact details.
- **Defense in Depth** — Zod v4 validation (stored on `req.validated` for Express 5 read-only `req.query` compatibility), escaped regex search terms, `helmet`, `cors`, `express-rate-limit`, and JSON body size limits (`100kb`).

## Tech Stack

- **Backend:** Node.js (`v22.17.1`), Express 5, Mongoose 9, Zod 4, MongoDB Atlas, `helmet`, `cors`, `morgan`, `express-rate-limit`
- **Frontend:** React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router, Lucide Icons
- **Testing:** Vitest 5, Supertest (isolated `findback_test` database)

## Project Structure

```text
findback/
├── client/                  # React + Vite + Tailwind v4 frontend
│   └── src/
│       ├── api/client.js
│       ├── components/      # Layout, badges, item cards, UI states
│       ├── context/         # MetaContext (/api/meta + /api/items/stats)
│       ├── pages/           # Dashboard, Browse, Report/Edit, Detail, Claims Inbox
│       └── utils/format.js
└── server/                  # Express 5 + Mongoose 9 REST API
    ├── src/
    │   ├── config/          # env.js, db.js
    │   ├── constants/       # categories.js, colorAliases.js, zones.js
    │   ├── controllers/     # itemController.js, claimController.js
    │   ├── middleware/      # errorHandler.js, validate.js
    │   ├── models/          # Item.js, Claim.js
    │   ├── routes/          # health, meta, items, claims
    │   ├── services/        # zoneGraph.js (BFS), matchScorer.js
    │   ├── utils/AppError.js
    │   ├── validators/      # itemValidators.js, claimValidators.js
    │   ├── app.js           # Express app (exported for Supertest)
    │   ├── server.js        # DB connection + HTTP listener
    │   └── seed.js          # Seeds 14 sample items & 4 claims
    └── tests/               # Unit + integration test suites
```

## Local Setup

### 1. Prerequisites
- Node.js 22+
- A MongoDB Atlas cluster (or local MongoDB instance) with separate `findback` and `findback_test` databases

### 2. Configure the Server
```bash
cd server
npm install
```
Copy `server/.env.example` to `server/.env` and fill in your values (matching the keys listed in `.env.example`, including your `findback` connection URI and `MONGODB_URI_TEST` pointing to `findback_test`).

### 3. Seed Sample Data
```bash
npm run seed
```
Clears and inserts 14 sample items (covering exact color matches, color family aliases, multi-hop BFS paths, and a disconnected annex pair) plus 4 claims (`2 PENDING`, `1 CLAIMED`, `1 RETURNED`).

### 4. Run Dev Servers
Run these in two separate terminals:

```bash
# Terminal 1 — API on http://localhost:5000
cd server
npm run dev
```

```bash
# Terminal 2 — React app on http://localhost:5173 (proxies /api -> :5000)
cd client
npm install
npm run dev
```

## Testing & Build

```bash
# Backend unit + integration tests (requires MONGODB_URI_TEST pointing to findback_test)
cd server
npm test
```

Latest verified test run: **42/42 passing across 5 test files** (`health`, `zoneGraph`, `matchScorer`, `validators`, `api.integration`). Integration tests explicitly guard against running on any database other than `findback_test`.

```bash
# Production frontend build check
cd client
npm run build
```

## API Overview

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | API and MongoDB connection health check |
| `GET` | `/api/meta` | Categories, item/claim statuses, zones, `zoneGraph`, and color families |
| `GET` | `/api/items/stats` | Counts for open lost, open found, claimed, returned, total, and pending claims |
| `GET` | `/api/items` | Filterable, paginated item list (`type`, `category`, `zone`, `status`, `q`, `page`, `limit`) |
| `POST` | `/api/items` | Create a lost or found item report |
| `GET` | `/api/items/:id` | Fetch single item (contact hidden) |
| `PATCH` | `/api/items/:id` | Update item details (blocked for `RETURNED` items) |
| `DELETE` | `/api/items/:id` | Delete item and cascade-delete linked claims |
| `GET` | `/api/items/:id/matches` | Ranked opposite-type `OPEN` matches with score breakdown (`minScore`, `limit`) |
| `PATCH` | `/api/items/:id/return` | Atomically mark a `CLAIMED` item as `RETURNED` |
| `GET` | `/api/items/:id/claims` | List claims submitted for an item |
| `POST` | `/api/items/:id/claims` | Submit a claim for an `OPEN` item |
| `GET` | `/api/claims` | List all claims (optional `status` filter) |
| `PATCH` | `/api/claims/:id` | Approve or reject a `PENDING` claim |

## Key Engineering Decisions

- **Split `app.js` and `server.js`:** Keeps Express middleware and routes decoupled from `app.listen()` so Supertest can test the app directly without binding a port.
- **Database-level concurrency guard:** Combining an atomic `Item.findOneAndUpdate({ _id, status: 'OPEN' }, ...)` lock with a named partial unique index prevents duplicate approved claims under concurrent requests.
- **Separate `findback` and `findback_test` databases:** Ensures integration tests reset state safely without wiping seeded demo data.
