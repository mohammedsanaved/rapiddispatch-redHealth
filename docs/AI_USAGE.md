# AI Usage Log

## Summary
AI assistance was used across Phases 0–8 to scaffold the Express 5 + React 19 TypeScript projects, implement pure domain rules, Prisma repositories, SQS/in-memory event adapters, and Vitest/Supertest/Testing Library suites. Concrete corrections made during verification:
- Updated ESLint rules for `_`-prefixed parameters (Express 4-arg error handler).
- Pinned `prisma` / `@prisma/client` to `^6.6.0` for Node 20 + `schema.prisma` datasource compatibility.
- Stored Zod-parsed `body`/`query`/`params` in `res.locals.validated` because `req.query` is a read-only getter in Express 5.
- Switched Vitest `frontend` pool to `threads` to avoid Windows `forks` teardown timeouts.
- Fixed `FOR UPDATE SKIP LOCKED` starvation in `PrismaAssignmentRepository` (revealed by real-Postgres `10 vs 5` concurrency tests) by ranking candidates in pure domain and locking one candidate at a time.
- Added Vite dev proxy + non-JSON guard in `api-client.ts`, `try/catch` in `CreateBookingForm`, and `requiredCoord` preprocessing in `schemas.ts`.

---

## Phase Log
- **Phase 0 (Scaffold):** Backend TS + Express 5 + Vitest + ESLint, Dockerfiles, `docker-compose.yml`, frontend Tailwind + Vitest.
- **Phase 1 (Pure Domain):** Test-first `status-machine`, `geo`, `ambulance-selector`, and `errors`.
- **Phase 2 (Database):** `schema.prisma`, `0001_init` migration with `one_active_booking_per_ambulance` partial unique index, and 12-ambulance Hyderabad `seed.ts`.
- **Phase 3 (REST API):** Zod contracts, ports, Prisma & in-memory adapters, `BookingService`, middleware, Express 5 routers, and Supertest suite.
- **Phase 4 (Atomic Assignment):** `PrismaAssignmentRepository`, `AssignmentService`, and real-Postgres concurrency integration tests.
- **Phase 5 (Events & Worker):** `DomainEventSchema`, `SqsEventPublisher`, `buildSmsText`, idempotent `notification-consumer.ts`, LocalStack init script, and contract tests.
- **Phase 6 (Dispatcher UI):** Mirrored schemas/types, `api-client.ts`, TanStack Query hooks, Board/Card/Form/Fleet components, and component tests.
- **Phase 8 (Docs & Polish):** Root `README.md`, condensed `AI_USAGE.md`, and full-stack verification.
