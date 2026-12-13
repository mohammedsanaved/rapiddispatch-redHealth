# RapidDispatch — Implementation Tasks

This task list breaks down the remaining work from [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) and [TECH_DECISIONS.md](./TECH_DECISIONS.md) into concrete, verifiable steps.

---

## Phase 0 — Scaffold
- [x] Initialize `backend/` Node.js + Express 5 + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) project (`package.json`, `tsconfig.json`, `eslint.config.js`, `.env.example`, `.gitignore`)
- [x] Add `vitest` unit/integration configs and `createApp(container)` + `/health` smoke test in `backend/`
- [x] Create root `docker-compose.yml` (`postgres:16`, `localstack` SQS with healthchecks, `backend`, `worker`, `frontend`)
- [x] Add `backend/Dockerfile` and `frontend/Dockerfile` (plus `frontend/nginx.conf` and `frontend/vercel.json`)
- [x] Add `frontend/.env.example` and configure `frontend/` for strict TS, Tailwind, TanStack Query, `react-hook-form`, `zod`, `vitest`, and `@testing-library/react`
- [ ] Commit: `chore: scaffold backend, frontend, and docker compose`

---

## Phase 1 — Pure Domain (Test-First)
> No Prisma, Express, AWS, or `Date.now()` imports in `backend/src/domain/`.

- [x] Define domain errors in `backend/src/domain/errors.ts` (`DomainError`, `InvalidTransitionError`, `NoAmbulanceAvailableError`, `AlreadyAssignedError`, `NotFoundError`)
- [x] Implement `backend/src/domain/status-machine.ts`:
  - `TRANSITIONS` transition table (`requested → assigned → en_route → at_pickup → to_hospital → completed`, `cancelled` allowed before `to_hospital`)
  - `nextStatus(current)`
  - `assertCanMove(from, to)`
  - `releasesAmbulance(status)`
- [x] Implement `backend/src/domain/geo.ts`: `haversineKm(a, b)`
- [x] Implement `backend/src/domain/ambulance-selector.ts`:
  - `selectAmbulance(booking, available)` (critical → nearest ALS if any free else nearest any; non-critical → nearest any; deterministic tie-break by `id`; `null` if empty)
- [x] Write unit tests (`status-machine.test.ts`, `geo.test.ts`, `ambulance-selector.test.ts`):
  - Every legal move & every illegal move (skips, backwards, terminal)
  - Cancel boundary (`at_pickup` OK, `to_hospital` rejected)
  - ALS-for-critical preference, ALS-busy fallback, tie-break by `id`, empty list
- [x] Run `npm test` and `npm run typecheck` in `backend/`
- [x] Append phase notes to `docs/AI_USAGE.md` and commit: `feat(domain): implement status machine, geo, and ambulance selector`

---

## Phase 2 — Database (Prisma + PostgreSQL)
- [x] Install `prisma` and `@prisma/client` in `backend/`
- [x] Create `backend/prisma/schema.prisma` with `Ambulance`, `Booking`, and `BookingStatusEvent` models and enums
- [x] Create initial Prisma migration and add raw SQL partial unique index backstop:
  ```sql
  CREATE UNIQUE INDEX one_active_booking_per_ambulance
  ON "Booking"("ambulanceId")
  WHERE status IN ('assigned', 'en_route', 'at_pickup', 'to_hospital');
  ```
- [x] Create `backend/prisma/seed.ts` with ≥ 12 ambulances (mix of `ALS` and `BLS`) around Hyderabad (`TS09-AMB-001` format)
- [x] Add `seed` script to `backend/package.json` (Prisma schema validated & client generated; run `prisma migrate deploy` + `npm run seed` once Compose Postgres is started)
- [x] Append phase notes to `docs/AI_USAGE.md` and commit: `feat(db): add prisma schema, partial unique index, and seed`

---

## Phase 3 — Contracts, Ports, Services & REST API
- [x] Define Zod request/response schemas and DTO types in `backend/src/contracts/`
- [x] Define ports in `backend/src/ports/` (`BookingRepository`, `AmbulanceRepository`, `EventPublisher`, `Clock`)
- [x] Implement Prisma repository adapters in `backend/src/adapters/` (plus in-memory test adapters)
- [x] Implement `BookingService` in `backend/src/services/` (create, list with pagination/priority sorting, get with history, advance/cancel status releasing ambulance in same transaction)
- [x] Implement `validate(schema)` middleware and central 4-arg `errorHandler` in `backend/src/middleware/` (`ZodError → 400`, `NotFoundError → 404`, `InvalidTransitionError | NoAmbulanceAvailableError | AlreadyAssignedError → 409`, unexpected → 500)
- [x] Implement thin Express 5 routers in `backend/src/routes/`:
  - `POST /bookings`
  - `GET /bookings?status=&priority=&page=&pageSize=` (`{ items, page, pageSize, total }`)
  - `GET /bookings/:id` (includes `history: [{ from, to, at }]`)
  - `PATCH /bookings/:id/status` (empty body = advance; `{ status: "cancelled" }` = cancel)
  - `GET /ambulances`
- [x] Wire dependencies in `backend/src/container.ts` and mount routers in `backend/src/app.ts`
- [x] Write `supertest` route tests (happy paths + 400/404/409 error paths)
- [x] Run `npm test` and `npm run typecheck` in `backend/`
- [x] Append phase notes to `docs/AI_USAGE.md` and commit: `feat(api): add contracts, services, and REST endpoints`

---

## Phase 4 — Concurrency-Safe Assignment
- [x] Implement `AssignmentService` in `backend/src/services/` (`PrismaAssignmentRepository` in `backend/src/adapters/`):
  - Single `$transaction`: lock booking `FOR UPDATE` (404 if missing, 409 if not `requested`)
  - `SELECT ... FROM "Ambulance" WHERE status='available' FOR UPDATE SKIP LOCKED` via `$queryRaw`
  - Pick unit using pure `selectAmbulance`; throw `NoAmbulanceAvailableError` (409) if `null`
  - Update ambulance → `busy`, booking → `assigned` + `ambulanceId`, insert `BookingStatusEvent`
- [x] Add `POST /bookings/:id/assign` route
- [x] Write real Postgres integration tests (`backend/src/services/assignment.int.test.ts`):
  - 2 bookings + 1 ambulance, `Promise.all` assign → 1× 200, 1× 409
  - Same booking assigned twice in parallel → 1× 200, 1× 409
  - 10 parallel assigns vs 5 ambulances → 5× 200, 5× 409, zero duplicate `ambulanceId`s
- [x] Run `npm test` (unit/route tests pass; run `npm run test:int` once Compose Postgres is started)
- [x] Append phase notes to `docs/AI_USAGE.md` and commit: `feat(assign): implement SKIP LOCKED atomic assignment`

---

## Phase 5 — Events & Notification Worker
- [x] Define `DomainEvent` union (`booking.assigned` | `booking.completed`) and `EventPublisher` port in `backend/src/ports/` (with Zod schema in `backend/src/contracts/events.ts`)
- [x] Implement `InMemoryEventPublisher` (for tests) and `SqsEventPublisher` (`@aws-sdk/client-sqs`, LocalStack endpoint from env) in `backend/src/adapters/`
- [x] Publish `booking.assigned` and `booking.completed` *after* DB commit (log publish failure without failing HTTP response)
- [x] Implement `backend/src/worker/`:
  - Pure `buildSmsText(event)` helper
  - Long-polling SQS consumer (`WaitTimeSeconds: 20`), Zod parse, idempotency dedupe by event id, log `SMS -> {phone}: {text}`, delete message on success
- [x] Add LocalStack queue initialization script (`docker/localstack/init-sqs.sh`) and `worker` service to `docker-compose.yml`
- [x] Write contract tests against both `InMemoryEventPublisher` and `SqsEventPublisher`, plus `buildSmsText` and consumer unit tests
- [x] Append phase notes to `docs/AI_USAGE.md` and commit: `feat(events): add SQS/in-memory publishers and worker consumer`

---

## Phase 6 — Dispatcher UI (React 19 + Vite)
- [x] Mirror backend Zod contracts and DTO types in `frontend/src/api/schemas.ts` and `frontend/src/api/types.ts`
- [x] Implement `frontend/src/api/api-client.ts` using `import.meta.env.VITE_API_URL`
- [x] Implement TanStack Query hooks in `frontend/src/hooks/` (`useBookings` with `refetchInterval: 3000`, `useAmbulances`, and mutations invalidating `['bookings']` + `['ambulances']`)
- [x] Build UI components in `frontend/src/components/`:
  - `Board` & `StatusColumn` (active statuses only, sorted critical → urgent → normal then oldest first, horizontal scroll on mobile)
  - `BookingCard` & `PriorityBadge` (Assign, Next status, Cancel buttons with visibility rules, disabled while mutating, inline API error `message`)
  - `CreateBookingForm` (hospital dropdown, lat/lng inputs + "use sample location" button)
  - `AmbulancePanel` (status, type)
  - `ErrorBanner` (loading / empty / API-down states)
- [x] Add `frontend/vercel.json` SPA rewrite (`/* -> /index.html`)
- [x] Write component tests with `vitest` + `@testing-library/react` (`BookingCard` button visibility & error display)
- [x] Run `npm test`, `npm run typecheck`, and `npm run build` in `frontend/`
- [x] Append phase notes to `docs/AI_USAGE.md` and commit: `feat(frontend): build dispatcher board UI`

---

## Phase 7 — Bonus Wins (Pick in Order)
- [x] `GET /reports/daily-summary` (bookings per status + average `requested → at_pickup` duration from `BookingStatusEvent`)
- [x] ETA on assign (`distanceKm / 40 km/h`), returned in assign response and `booking.assigned` event
- [ ] Optional: deploy `frontend/` to Vercel if backend has a public URL

---

## Phase 8 — Docs, Verification & Polish
- [x] Write root `README.md` (Overview, one-command Quick Start, ASCII Architecture, API table with curl examples, Status rules, Concurrency design, Queue choice & why, Testing, Design decisions link to `TECH_DECISIONS.md`, Known gaps / next steps, AI usage note)
- [x] Condense `docs/AI_USAGE.md` into the final 5–10 line summary with concrete corrections
- [ ] Test full stack from a fresh clone with `docker compose up --build`
- [x] Verify `npm test`, `npm run test:int`, `npm run typecheck`, and `npm run lint` across `backend/` and `frontend/`
- [ ] Rehearse 45-min review call walkthrough (using `TECH_DECISIONS.md` and `.claude/skills/review-call-prep`)
- [ ] Commit: `docs: finalize README, AI usage note, and verification`
