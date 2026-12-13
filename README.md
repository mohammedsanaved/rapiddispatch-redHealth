# RapidDispatch

Emergency ambulance dispatch system built with **Node.js + Express 5 + TypeScript + Prisma + PostgreSQL + SQS (LocalStack)** and a **React 19 + Vite + Tailwind + TanStack Query** dispatcher board.

---

## Quick Start

### 1. One-command full stack (Docker Compose)
```bash
docker compose up --build
```
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:3001
- **PostgreSQL:** `localhost:5433` (databases: `rapiddispatch` and `rapiddispatch_test`)
- **LocalStack (SQS):** `localhost:4566` (queue `rapiddispatch-notifications` created automatically)

> Note: On first boot, run Prisma migrations and seed the 12 Hyderabad ambulances:
> ```bash
> cd backend && npx prisma migrate deploy && npm run seed
> ```

### 2. Local development (Postgres in Docker, apps on host)
```bash
# Terminal 1 — Start Postgres (and optionally LocalStack)
docker compose up -d postgres localstack

# Terminal 2 — Backend (port 3001)
cd backend
cp .env.example .env   # if not already present
npx prisma migrate deploy
npm run seed
npm run dev

# Terminal 3 — Notification Worker (optional, requires LocalStack)
cd backend
npx tsx src/worker/index.ts

# Terminal 4 — Frontend (port 5173)
cd frontend
cp .env.example .env   # if not already present
npm run dev
```

---

## Architecture

```
+---------------------------+        HTTP / JSON         +-----------------------------------+
|  Frontend (React 19 SPA)  | -------------------------> |  Backend (Express 5 + TypeScript) |
|  Vite + TanStack Query    |    (3s polling + REST)     |  routes -> services -> domain     |
+---------------------------+                            +-----------------+-----------------+
                                                                           |
                                                    +----------------------+----------------------+
                                                    |                                             |
                                                    v                                             v
                                         +---------------------+                       +---------------------+
                                         |  PostgreSQL 16      |                       |  LocalStack (SQS)   |
                                         |  Prisma + raw SQL   |                       |  EventPublisher     |
                                         |  SKIP LOCKED + idx  |                       +----------+----------+
                                         +---------------------+                                  |
                                                                                                  v
                                                                                       +---------------------+
                                                                                       |  Worker Process     |
                                                                                       |  Long-poll + SMS    |
                                                                                       +---------------------+
```

- **Layers:** `routes → services → (domain + ports) ← adapters`.
- **Pure Domain (`backend/src/domain/`):** Zero imports from Prisma, Express, AWS, or `Date.now()`.
- **Separate Contracts:** Zod schemas live in `backend/src/contracts/` and are mirrored in `frontend/src/api/schemas.ts`.

---

## API Reference

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check (`{ status: "ok" }`) |
| `POST` | `/bookings` | Create a new booking (`201`) |
| `GET` | `/bookings` | Paginated bookings (`?status=&priority=&page=&pageSize=`), sorted `critical → urgent → normal` then `createdAt` |
| `GET` | `/bookings/:id` | Booking details including `history: [{ from, to, at }]` |
| `POST` | `/bookings/:id/assign` | Atomically assign nearest available ambulance (ALS-first for `critical`) with `etaMinutes` |
| `PATCH` | `/bookings/:id/status` | Empty body `{}` advances to next status; `{ "status": "cancelled" }` cancels |
| `GET` | `/ambulances` | List all ambulances with type (`ALS`/`BLS`) and status (`available`/`busy`) |
| `GET` | `/reports/daily-summary` | Daily booking counts by status + avg `requested → at_pickup` minutes |

### `curl` Examples
```bash
# Create booking
curl -s -X POST http://localhost:3001/bookings \
  -H "Content-Type: application/json" \
  -d '{"patientName":"Aarav Sharma","phone":"+919876543210","hospital":"Apollo Jubilee Hills","pickupLat":17.4325,"pickupLng":78.407,"priority":"critical"}'

# Assign nearest ambulance
curl -s -X POST http://localhost:3001/bookings/<BOOKING_ID>/assign

# Advance status
curl -s -X PATCH http://localhost:3001/bookings/<BOOKING_ID>/status \
  -H "Content-Type: application/json" -d '{}'

# Cancel booking (allowed before to_hospital)
curl -s -X PATCH http://localhost:3001/bookings/<BOOKING_ID>/status \
  -H "Content-Type: application/json" -d '{"status":"cancelled"}'
```

---

## Status Rules

- **Forward chain:** `requested → assigned → en_route → at_pickup → to_hospital → completed`
- **Cancellation:** Allowed from `requested`, `assigned`, `en_route`, and `at_pickup`. Rejected (`409 INVALID_TRANSITION`) once `to_hospital`, `completed`, or `cancelled`.
- **Ambulance release:** Moving to `completed` or `cancelled` sets the assigned ambulance back to `available` in the same database transaction.

---

## Concurrency Design (No Double-Booking)

Inside a single Prisma `$transaction`:
1. Lock the target booking row (`SELECT ... FROM "Booking" WHERE id = $1 FOR UPDATE`) and verify `requested` status.
2. Read available ambulances and rank them in pure domain (`rankAmbulances`: ALS-first for `critical`, then Haversine distance, deterministic `id` tie-break).
3. Lock one candidate at a time via `SELECT ... FROM "Ambulance" WHERE id = $1 AND status = 'available' FOR UPDATE SKIP LOCKED` so concurrent dispatchers never block or double-book, and instead claim the next-nearest unit.
4. Update ambulance → `busy`, booking → `assigned`, and insert `BookingStatusEvent`.
5. **DB backstop:** Partial unique index `one_active_booking_per_ambulance` on `"Booking"("ambulanceId") WHERE status IN ('assigned', 'en_route', 'at_pickup', 'to_hospital')`.

---

## Queue Choice & Why

- `EventPublisher` is a port (`publish(event)`) with two interchangeable adapters: `SqsEventPublisher` (LocalStack/AWS SQS) and `InMemoryEventPublisher` (tests/offline dev).
- Events (`booking.assigned`, `booking.completed`) are published **after** the DB transaction commits so notification failures never block dispatching.
- The `worker/` consumer runs as a separate process, long-polls SQS (`WaitTimeSeconds: 20`), validates payloads with Zod, deduplicates by `eventId` for at-least-once idempotency, logs `SMS -> {phone}: {text}`, and deletes messages only on success.
- Swapping the consumer to AWS Lambda later requires zero changes to `services/` or `domain/`.

---

## Testing

```bash
# Backend unit & Supertest route tests
cd backend && npm test

# Backend real-Postgres concurrency integration tests (requires Compose Postgres)
cd backend && npm run test:int

# Backend typecheck, lint & build
cd backend && npm run typecheck && npm run lint && npm run build

# Frontend unit/component tests, typecheck, lint & build
cd frontend && npm test && npm run typecheck && npm run lint && npm run build
```

---

## Design Decisions

See [docs/TECH_DECISIONS.md](./docs/TECH_DECISIONS.md) for the SOLID-justified technology choices and trade-offs.

---

## Known Gaps / Next Steps

- **Transactional outbox:** Currently events are published after DB commit; a crash between commit and SQS publish could drop an event. Adding an outbox table + relay removes this window.
- **Authentication & RBAC:** Dispatcher endpoints are currently unauthenticated.
- **Real-time push (SSE / WebSockets):** Frontend currently polls every 3 seconds via TanStack Query.
- **Road-network ETA:** Distance uses Haversine straight-line km; integrating a routing engine (OSRM / Google Maps) would give real travel-time ETAs.
- **Idempotency keys:** Adding `Idempotency-Key` support on `POST /bookings` would prevent duplicate bookings on client retries.
- **AWS Lambda consumer & observability:** Replace the long-polling worker with an SQS-triggered Lambda and add OpenTelemetry / structured `pino` logging + rate limiting.

---

## AI Usage Note

AI assistance was used to scaffold the TypeScript/Express/Vite setup, generate boilerplate tests, and draft documentation across phases. Key manual/verification corrections made:
1. Changed `FOR UPDATE SKIP LOCKED` from locking all available rows at once (which starved parallel requests in `10 vs 5` real-Postgres integration tests) to locking one ranked candidate at a time.
2. Moved Zod-validated Express 5 `query`/`params` storage to `res.locals.validated` because `req.query` is read-only in Express 5.
3. Pinned Prisma to `^6.6.0` for Node 20 compatibility, added Vite dev proxy + non-JSON guard for unset `VITE_API_URL`, and added `try/catch` + `requiredCoord` preprocessing in the frontend booking form.

See [docs/AI_USAGE.md](./docs/AI_USAGE.md) and [docs/BUG_FIXES.md](./docs/BUG_FIXES.md) for full details.
