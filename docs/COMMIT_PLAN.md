# RapidDispatch — Phase-Wise Commit Plan

This plan organizes all 110 non-ignored files in `rapiddispatch-kit/` into 9 phase-wise conventional commits matching `docs/IMPLEMENTATION_PLAN.md`.

---

## Commit 1: `chore: scaffold backend, frontend, and docker compose`
- **Phase:** 0 — Scaffold
- **Task:** Set up independent `backend/` (Node.js + Express 5 + TypeScript strict) and `frontend/` (React 19 + Vite + Tailwind + Vitest) projects along with Docker Compose infrastructure.
- **What was implemented:**
  - Configured `backend/` (`package.json`, strict `tsconfig.json` with `noUncheckedIndexedAccess`, ESLint, Vitest unit/integration configs, `Dockerfile`, and `src/server.ts`).
  - Configured `frontend/` (Vite + React 19 + Tailwind v4, strict TS, Vitest `threads` pool + `/bookings` dev proxy, `Dockerfile`, `nginx.conf`, `vercel.json`, `.env.example`).
  - Added root `docker-compose.yml` (`postgres:16-alpine`, `localstack/localstack:3`, `backend`, `worker`, `frontend`), `docker/postgres/init-dbs.sql` (`rapiddispatch_test`), `.gitignore`, `CLAUDE.md`, and `.claude/skills/`.
- **Files (grouped by folder):**
  - `.gitignore` — root ignore rules for `.env` and build artifacts
  - `CLAUDE.md` — project architecture and working rules
  - `docker-compose.yml` — multi-service Postgres, LocalStack, API, worker, web stack
  - `docker/postgres/init-dbs.sql` — creates `rapiddispatch_test` database on init
  - `.claude/skills/atomic-assignment/SKILL.md` — assignment concurrency skill instructions
  - `.claude/skills/compose-and-readme/SKILL.md` — compose and README skill instructions
  - `.claude/skills/dispatcher-board-ui/SKILL.md` — frontend UI skill instructions
  - `.claude/skills/domain-status-machine/SKILL.md` — pure domain skill instructions
  - `.claude/skills/express-api-conventions/SKILL.md` — Express 5 API skill instructions
  - `.claude/skills/queue-port-adapter/SKILL.md` — SQS queue skill instructions
  - `.claude/skills/review-call-prep/SKILL.md` — review call prep skill instructions
  - `.claude/skills/test-first-core/SKILL.md` — TDD testing skill instructions
  - `backend/.gitignore` — backend ignore rules
  - `backend/Dockerfile` — multi-stage Node 20 backend image
  - `backend/eslint.config.js` — TypeScript ESLint rules (`no-explicit-any`)
  - `backend/package.json` — backend scripts and dependencies
  - `backend/package-lock.json` — locked backend dependency tree
  - `backend/tsconfig.json` — strict TypeScript compiler configuration
  - `backend/vitest.config.ts` — Vitest unit test configuration
  - `backend/vitest.int.config.ts` — Vitest Postgres integration test configuration
  - `backend/src/server.ts` — Express server startup entrypoint
  - `frontend/.env.example` — frontend API URL template
  - `frontend/.gitignore` — frontend ignore rules
  - `frontend/Dockerfile` — multi-stage Vite + Nginx image
  - `frontend/eslint.config.js` — React + TypeScript ESLint configuration
  - `frontend/index.html` — SPA HTML entrypoint
  - `frontend/nginx.conf` — Nginx SPA fallback routing config
  - `frontend/package.json` — frontend scripts and dependencies
  - `frontend/package-lock.json` — locked frontend dependency tree
  - `frontend/public/favicon.svg` — app favicon
  - `frontend/public/icons.svg` — Vite template SVG sprite
  - `frontend/README.md` — Vite template README
  - `frontend/src/App.css` — Vite template stylesheet
  - `frontend/src/assets/hero.png` — Vite template asset
  - `frontend/src/assets/react.svg` — React logo asset
  - `frontend/src/assets/vite.svg` — Vite logo asset
  - `frontend/tsconfig.app.json` — strict app TypeScript config
  - `frontend/tsconfig.json` — root TypeScript project references
  - `frontend/tsconfig.node.json` — Vite config TypeScript settings
  - `frontend/vercel.json` — Vercel SPA rewrite config
  - `frontend/vite.config.ts` — Vite, Tailwind, dev proxy, Vitest config
- **Suggested `git add` paths:** `.gitignore CLAUDE.md docker-compose.yml docker/postgres/init-dbs.sql .claude backend/.gitignore backend/Dockerfile backend/eslint.config.js backend/package.json backend/package-lock.json backend/tsconfig.json backend/vitest.config.ts backend/vitest.int.config.ts backend/src/server.ts frontend/.env.example frontend/.gitignore frontend/Dockerfile frontend/eslint.config.js frontend/index.html frontend/nginx.conf frontend/package.json frontend/package-lock.json frontend/public frontend/README.md frontend/src/App.css frontend/src/assets frontend/tsconfig*.json frontend/vercel.json frontend/vite.config.ts`
- **Check before committing:** `docker compose config --quiet && cd frontend && npm run typecheck && npm run lint`

---

## Commit 2: `feat(domain): implement status machine, geo, and ambulance selector`
- **Phase:** 1 — Pure Domain (Test-First)
- **Task:** Build framework-free domain rules for booking transitions, Haversine distance/ETA, and ambulance selection with unit tests.
- **What was implemented:**
  - Typed domain error hierarchy (`DomainError`, `InvalidTransitionError`, `NoAmbulanceAvailableError`, `AlreadyAssignedError`, `NotFoundError`).
  - Data-driven `TRANSITIONS` state machine (`assertCanMove`, `nextStatus`, `releasesAmbulance`) enforcing cancellation before `to_hospital`.
  - Pure `haversineKm` and `estimateEtaMinutes` (40 km/h) plus `rankAmbulances` / `selectAmbulance` (ALS-first for `critical`, deterministic `id` tie-break).
- **Files (grouped by folder):**
  - `backend/src/domain/errors.ts` — domain error classes mapped to HTTP codes
  - `backend/src/domain/status-machine.ts` — booking lifecycle transition table and helpers
  - `backend/src/domain/status-machine.test.ts` — unit tests for legal/illegal moves
  - `backend/src/domain/geo.ts` — Haversine distance and ETA estimation
  - `backend/src/domain/geo.test.ts` — unit tests for distance and ETA
  - `backend/src/domain/ambulance-selector.ts` — pure ALS-first ambulance ranking and selection
  - `backend/src/domain/ambulance-selector.test.ts` — unit tests for selection and tie-breaks
- **Suggested `git add` paths:** `backend/src/domain/`
- **Check before committing:** `cd backend && npm test -- src/domain && npm run typecheck && npm run lint`

---

## Commit 3: `feat(db): add prisma schema, partial unique index, and seed`
- **Phase:** 2 — Database
- **Task:** Define PostgreSQL schema via Prisma, enforce single-active-booking-per-ambulance at the DB level, and seed 12 Hyderabad ambulances.
- **What was implemented:**
  - `Ambulance`, `Booking`, and `BookingStatusEvent` models and enums in `schema.prisma`.
  - Initial migration `0001_init` including the `one_active_booking_per_ambulance` partial unique index backstop.
  - Idempotent `seed.ts` upserting 12 `ALS`/`BLS` ambulances (`TS09-AMB-001`–`TS09-AMB-012`) across Hyderabad.
- **Files (grouped by folder):**
  - `backend/prisma/schema.prisma` — Prisma models and PostgreSQL enums
  - `backend/prisma/migrations/migration_lock.toml` — Prisma provider lockfile
  - `backend/prisma/migrations/0001_init/migration.sql` — initial tables, indexes, and partial unique index
  - `backend/prisma/seed.ts` — idempotent seed for 12 Hyderabad ambulances
- **Suggested `git add` paths:** `backend/prisma/`
- **Check before committing:** `cd backend && npx prisma validate && npx prisma generate`

---

## Commit 4: `feat(api): add contracts, services, and REST endpoints`
- **Phase:** 3 — REST API
- **Task:** Implement Zod request/response contracts, repository/clock/event ports, Prisma & in-memory adapters, `BookingService`, middleware, and Express 5 routers.
- **What was implemented:**
  - Zod schemas and DTOs in `contracts/booking.ts` and ports in `ports/index.ts`.
  - `PrismaBookingRepository` (priority-sorted `findMany` skipping unnecessary `COUNT(*)`, compare-and-set `updateStatus` releasing ambulances in the same transaction), `PrismaAmbulanceRepository`, `SystemClock`, `InMemoryEventPublisher`, and in-memory test repositories.
  - `BookingService`, `validate` (`res.locals.validated`), 4-arg `errorHandler`, `bookings` + `ambulances` routers, `container.ts`, `app.ts`, and `supertest` route tests.
- **Files (grouped by folder):**
  - `backend/src/contracts/booking.ts` — Zod validation schemas and API DTOs
  - `backend/src/ports/index.ts` — repository, event publisher, and clock interfaces
  - `backend/src/adapters/system-clock.ts` — system `Clock` implementation
  - `backend/src/adapters/in-memory-event-publisher.ts` — in-memory `EventPublisher` for tests
  - `backend/src/adapters/in-memory-repositories.ts` — in-memory repositories for fast route tests
  - `backend/src/adapters/prisma-ambulance-repository.ts` — Prisma ambulance queries
  - `backend/src/adapters/prisma-booking-repository.ts` — Prisma booking CRUD and transactional status updates
  - `backend/src/services/booking-service.ts` — booking lifecycle and ambulance listing use-cases
  - `backend/src/middleware/validate.ts` — Zod request validation middleware
  - `backend/src/middleware/error-handler.ts` — centralized 4-arg Express 5 error mapper
  - `backend/src/routes/bookings.ts` — `/bookings` REST endpoints
  - `backend/src/routes/ambulances.ts` — `/ambulances` REST endpoint
  - `backend/src/container.ts` — dependency injection wiring
  - `backend/src/app.ts` — `createApp(container)` Express factory
  - `backend/src/app.test.ts` — `/health` and 404 smoke tests
  - `backend/src/routes/routes.test.ts` — Supertest API route tests
- **Suggested `git add` paths:** `backend/src/contracts/booking.ts backend/src/ports backend/src/adapters/system-clock.ts backend/src/adapters/in-memory-*.ts backend/src/adapters/prisma-ambulance-repository.ts backend/src/adapters/prisma-booking-repository.ts backend/src/services/booking-service.ts backend/src/middleware backend/src/routes/bookings.ts backend/src/routes/ambulances.ts backend/src/routes/routes.test.ts backend/src/container.ts backend/src/app.ts backend/src/app.test.ts`
- **Check before committing:** `cd backend && npm test && npm run typecheck && npm run lint`

---

## Commit 5: `feat(assign): implement SKIP LOCKED atomic assignment`
- **Phase:** 4 — Concurrency-Safe Assignment
- **Task:** Prevent double-booking under concurrent dispatchers using PostgreSQL row locks (`FOR UPDATE SKIP LOCKED`) and prove it against real Postgres.
- **What was implemented:**
  - `PrismaAssignmentRepository.assignAtomic`: locks target booking `FOR UPDATE`, ranks available ambulances via `rankAmbulances`, locks one candidate at a time with `FOR UPDATE SKIP LOCKED`, updates ambulance/booking, and records `BookingStatusEvent`.
  - `AssignmentService`: computes ETA, commits assignment, and publishes `booking.assigned` after commit.
  - Real-Postgres integration tests (`2 vs 1`, duplicate parallel assign, and `10 vs 5` parallel assigns).
- **Files (grouped by folder):**
  - `backend/src/adapters/prisma-assignment-repository.ts` — `FOR UPDATE SKIP LOCKED` atomic assignment
  - `backend/src/services/assignment-service.ts` — assignment orchestration and post-commit event publish
  - `backend/src/services/assignment.int.test.ts` — real-Postgres concurrency integration tests
- **Suggested `git add` paths:** `backend/src/adapters/prisma-assignment-repository.ts backend/src/services/assignment-service.ts backend/src/services/assignment.int.test.ts`
- **Check before committing:** `cd backend && npm run test:int && npm run typecheck`

---

## Commit 6: `feat(events): add SQS/in-memory publishers and worker consumer`
- **Phase:** 5 — Events & Notification Worker
- **Task:** Decouple SMS notifications behind `EventPublisher` using SQS (LocalStack) and a separate idempotent long-polling worker process.
- **What was implemented:**
  - `DomainEventSchema` Zod union for `booking.assigned` and `booking.completed`.
  - `SqsEventPublisher` (`@aws-sdk/client-sqs`) + shared contract test suite passing for both `InMemoryEventPublisher` and `SqsEventPublisher`.
  - `buildSmsText`, idempotent `notification-consumer.ts` (`WaitTimeSeconds: 20`, `eventId` dedupe, delete-on-success), `worker/index.ts`, and `docker/localstack/init-sqs.sh`.
- **Files (grouped by folder):**
  - `backend/src/contracts/events.ts` — Zod schemas for domain events
  - `backend/src/adapters/sqs-event-publisher.ts` — AWS SQS `EventPublisher` adapter
  - `backend/src/adapters/event-publisher.test.ts` — shared contract tests for both publishers
  - `backend/src/worker/sms-formatter.ts` — pure SMS text formatter
  - `backend/src/worker/sms-formatter.test.ts` — SMS formatter unit tests
  - `backend/src/worker/notification-consumer.ts` — idempotent long-polling SQS consumer
  - `backend/src/worker/notification-consumer.test.ts` — consumer unit tests
  - `backend/src/worker/index.ts` — standalone worker process entrypoint
  - `docker/localstack/init-sqs.sh` — LocalStack startup queue creation script
- **Suggested `git add` paths:** `backend/src/contracts/events.ts backend/src/adapters/sqs-event-publisher.ts backend/src/adapters/event-publisher.test.ts backend/src/worker docker/localstack/init-sqs.sh`
- **Check before committing:** `cd backend && npm test && npm run typecheck && npm run build`

---

## Commit 7: `feat(frontend): build 100vh dispatcher board UI`
- **Phase:** 6 — Dispatcher UI
- **Task:** Build the React 19 + Vite dispatcher dashboard with mirrored Zod contracts, 3s polling, optimistic mutations, inline validation, and a `100vh` viewport-locked layout.
- **What was implemented:**
  - Mirrored `schemas.ts` (with `requiredCoord` validation) + `api-client.ts` (non-JSON response guard) + TanStack Query hooks (`staleTime: 2000`, `refetchIntervalInBackground: false`, optimistic advance/cancel with rollback).
  - Memoized `Board` + `BookingCard`, `StatusColumn`, `CreateBookingForm` (`mode: "onTouched"` inline validation), `AmbulancePanel`, `PriorityBadge`, `ErrorBanner`, and `.thin-scrollbar` CSS.
  - Vitest + `@testing-library/react` tests for `BookingCard`, `CreateBookingForm`, `App`, `schemas`, and `api-client`.
- **Files (grouped by folder):**
  - `frontend/src/api/schemas.ts` — mirrored Zod contracts and coordinate validation
  - `frontend/src/api/schemas.test.ts` — schema validation unit tests
  - `frontend/src/api/types.ts` — frontend DTO TypeScript interfaces
  - `frontend/src/api/api-client.ts` — typed fetch wrapper and `ApiError`
  - `frontend/src/api/api-client.test.ts` — non-JSON response handling test
  - `frontend/src/hooks/use-dispatch.ts` — TanStack Query polling and optimistic mutations
  - `frontend/src/components/PriorityBadge.tsx` — color-coded priority badge
  - `frontend/src/components/ErrorBanner.tsx` — accessible alert banner
  - `frontend/src/components/BookingCard.tsx` — memoized card with status-based action buttons
  - `frontend/src/components/BookingCard.test.tsx` — button visibility and error state tests
  - `frontend/src/components/StatusColumn.tsx` — scrollable Kanban column container
  - `frontend/src/components/Board.tsx` — memoized active booking board
  - `frontend/src/components/CreateBookingForm.tsx` — inline-validated booking creation form
  - `frontend/src/components/AmbulancePanel.tsx` — scrollable fleet status sidebar
  - `frontend/src/index.css` — Tailwind import and `.thin-scrollbar` styles
  - `frontend/src/App.tsx` — `100vh` viewport-locked dashboard layout
  - `frontend/src/App.test.tsx` — dashboard shell smoke test
  - `frontend/src/main.tsx` — `QueryClientProvider` root mount
- **Suggested `git add` paths:** `frontend/src/api frontend/src/hooks frontend/src/components/PriorityBadge.tsx frontend/src/components/ErrorBanner.tsx frontend/src/components/BookingCard.tsx frontend/src/components/BookingCard.test.tsx frontend/src/components/StatusColumn.tsx frontend/src/components/Board.tsx frontend/src/components/CreateBookingForm.tsx frontend/src/components/AmbulancePanel.tsx frontend/src/index.css frontend/src/App.tsx frontend/src/App.test.tsx frontend/src/main.tsx`
- **Check before committing:** `cd frontend && npm test && npm run typecheck && npm run lint && npm run build`

---

## Commit 8: `feat(reports): add daily summary endpoint and assign ETA`
- **Phase:** 7 — Bonus
- **Task:** Expose `GET /reports/daily-summary` (with SQL-aggregated pickup latency) alongside ETA calculation on assignment.
- **What was implemented:**
  - `PrismaReportRepository` using `groupBy` for daily status counts and `$queryRaw` SQL `AVG` for `requested → at_pickup` minutes.
  - `ReportService` and `GET /reports/daily-summary` Express router.
- **Files (grouped by folder):**
  - `backend/src/adapters/prisma-report-repository.ts` — SQL aggregate daily summary repository
  - `backend/src/services/report-service.ts` — UTC daily window report service
  - `backend/src/routes/reports.ts` — `GET /reports/daily-summary` router
- **Suggested `git add` paths:** `backend/src/adapters/prisma-report-repository.ts backend/src/services/report-service.ts backend/src/routes/reports.ts`
- **Check before committing:** `cd backend && npm test && npm run typecheck && npm run lint`

---

## Commit 9: `perf: optimize 100vh layout, caching, optimistic UI, and SQL`
- **Phase:** 9 — Performance & Layout Optimizations
- **Task:** Lock the dispatcher board to a `100vh` viewport with independent scrolling, memoize rendering, tune TanStack Query caching/optimistic updates, and optimize Prisma/SQL queries.
- **What was implemented:**
  - `100vh` viewport-locked layout (`App.tsx`, `StatusColumn.tsx`, `AmbulancePanel.tsx`, `index.css`) with `.thin-scrollbar` and `min-h-0` / `minmax(0, 1fr)`.
  - Memoized `Board.tsx` grouping/sorting (`useMemo`, `useCallback`) and `React.memo` on `BookingCard.tsx`.
  - TanStack Query `staleTime: 2000`, `refetchIntervalInBackground: false`, and optimistic `useAdvanceStatus`/`useCancelBooking` updates in `use-dispatch.ts`.
  - Inline `react-hook-form` validation (`mode: "onTouched"`) in `CreateBookingForm.tsx` + `CreateBookingForm.test.tsx`.
  - Backend conditional `COUNT(*)` skip in `prisma-booking-repository.ts` and PostgreSQL `AVG` aggregate in `prisma-report-repository.ts`.
- **Files (grouped by folder):**
  - `frontend/src/components/CreateBookingForm.test.tsx` — inline validation unit test added with optimization pass
  - `docs/PERFORMANCE.md` — `100vh` layout, caching, and SQL optimization notes
  - *(Note: the 10 existing files modified in this pass — `App.tsx`, `StatusColumn.tsx`, `AmbulancePanel.tsx`, `index.css`, `Board.tsx`, `BookingCard.tsx`, `use-dispatch.ts`, `CreateBookingForm.tsx`, `prisma-booking-repository.ts`, `prisma-report-repository.ts` — are already assigned to Commits 4, 7, and 8 to avoid duplicate entries in this single-tree plan.)*
- **Suggested `git add` paths:** `frontend/src/components/CreateBookingForm.test.tsx docs/PERFORMANCE.md`
- **Check before committing:** `cd backend && npm test && cd ../frontend && npm test && npm run build`

---

## Commit 10: `docs: add README, architecture decisions, and verification logs`
- **Phase:** 8 — Docs & Polish
- **Task:** Document architecture, setup, design decisions, bug fixes, AI usage, and commit plan.
- **What was implemented:**
  - Comprehensive `README.md` with quick start, ASCII architecture, API `curl` examples, concurrency & queue explanations, and known gaps.
  - Supporting docs in `docs/` (`IMPLEMENTATION_PLAN.md`, `TECH_DECISIONS.md`, `TASKS.md`, `AI_USAGE.md`, `BUG_FIXES.md`, `COMMIT_PLAN.md`).
- **Files (grouped by folder):**
  - `README.md` — project overview, quick start, API, and gaps
  - `docs/IMPLEMENTATION_PLAN.md` — phased implementation roadmap
  - `docs/TECH_DECISIONS.md` — SOLID-justified technology choices
  - `docs/TASKS.md` — phase-by-phase implementation checklist
  - `docs/AI_USAGE.md` — condensed AI usage summary and corrections
  - `docs/BUG_FIXES.md` — backend, frontend, and concurrency bug fixes
  - `docs/COMMIT_PLAN.md` — phase-wise git commit plan
- **Suggested `git add` paths:** `README.md docs/IMPLEMENTATION_PLAN.md docs/TECH_DECISIONS.md docs/TASKS.md docs/AI_USAGE.md docs/BUG_FIXES.md docs/COMMIT_PLAN.md`
- **Check before committing:** `cd backend && npm test && cd ../frontend && npm test`

---

## Summary Table

| Commit | Message | Files |
|---|---|---:|
| 1 | `chore: scaffold backend, frontend, and docker compose` | 41 |
| 2 | `feat(domain): implement status machine, geo, and ambulance selector` | 7 |
| 3 | `feat(db): add prisma schema, partial unique index, and seed` | 4 |
| 4 | `feat(api): add contracts, services, and REST endpoints` | 16 |
| 5 | `feat(assign): implement SKIP LOCKED atomic assignment` | 3 |
| 6 | `feat(events): add SQS/in-memory publishers and worker consumer` | 9 |
| 7 | `feat(frontend): build 100vh dispatcher board UI` | 18 |
| 8 | `feat(reports): add daily summary endpoint and assign ETA` | 3 |
| 9 | `perf: optimize 100vh layout, caching, optimistic UI, and SQL` | 2 |
| 10 | `docs: add README, architecture decisions, and verification logs` | 7 |
| **Total** | | **110** |

## Coverage Check
- **Total non-ignored files in repo:** 109 existing files + `docs/COMMIT_PLAN.md` = **110 files**.
- **Total files listed in plan:** **110 files** (41 + 7 + 4 + 16 + 3 + 9 + 18 + 3 + 2 + 7 = 110).
- **Missing files:** None.
- **Duplicated files:** None.

## Risks
- **Git root warning:** `rapiddispatch-kit/` currently does not have its own `.git` directory (`git status` previously traversed up to `C:\Users\Admin`). Run `git init` inside `rapiddispatch-kit/` before staging/committing so parent user directories are never tracked.
- **Local `.env` files:** `backend/.env` and `frontend/.env` exist on disk for local dev; both are excluded by `.gitignore` and `backend/.gitignore` — verify `git status` never shows them before committing.
- **Missing `backend/.env.example`:** `frontend/.env.example` exists, but `backend/.env.example` is absent; consider adding it in Commit 1 or Commit 9 if desired.
- **Generated / untracked build artifacts:** Ensure `backend/dist/`, `frontend/dist/`, `node_modules/`, and `*.tsbuildinfo` remain ignored.

## Overlap Notes
- `backend/src/domain/geo.ts` & `geo.test.ts` include `estimateEtaMinutes` (Phase 7) alongside `haversineKm` (Phase 1); placed in **Commit 2 (Phase 1)** as the earliest phase where `geo.ts` is introduced.
- `backend/src/ports/index.ts`, `backend/src/adapters/in-memory-repositories.ts`, `backend/src/container.ts`, `backend/src/app.ts`, `backend/src/routes/bookings.ts`, and `backend/src/routes/routes.test.ts` were extended across Phases 3, 4, 5, and 7; placed in **Commit 4 (Phase 3)** where the REST API layer is introduced.
- `backend/src/services/assignment-service.ts` includes Phase 7 ETA calculation; placed in **Commit 5 (Phase 4)** where `AssignmentService` is introduced.
- `docker-compose.yml` was updated in Phase 5 (`worker` command + LocalStack init mount) and Postgres dev setup (port `5433` + `init-dbs.sql`); placed in **Commit 1 (Phase 0)** where Compose is scaffolded.
