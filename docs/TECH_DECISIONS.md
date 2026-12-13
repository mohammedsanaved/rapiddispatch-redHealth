# Technology Decisions — justified with SOLID

Each decision: **choice → why → SOLID principle(s) → alternative rejected**.
Use this as your script for the "design choices" part of the review call.

## SOLID quick map for this project
| Principle | Where it shows up |
|---|---|
| **S**ingle Responsibility | Routes (HTTP only), services (use-cases), domain (rules), adapters (I/O), worker (notifications) |
| **O**pen/Closed | New status/priority/selection rule = add data/strategy, not edit core logic |
| **L**iskov Substitution | `InMemoryEventPublisher` and `SqsEventPublisher` are interchangeable behind one port |
| **I**nterface Segregation | Small ports: `EventPublisher`, `BookingRepository`, `AmbulanceRepository`, `Clock` — not one giant `Database` |
| **D**ependency Inversion | Services depend on ports; `container.ts` wires adapters at the edge |

## 1. Language: TypeScript strict, on API + web
- **Why:** Required. Types catch contract drift inside each project at compile time; the API contract is explicit zod schemas.
- **SOLID:** *I* — each project exposes/consumes only the DTOs it needs.
- **Rejected:** Plain JS (no compile-time contract).

## 2. Two separate projects: `backend/` and `frontend/`
- **Why:** Mirrors how real teams deploy (API on a server, SPA on a CDN/Vercel). Each has its own dependencies, tests and Dockerfile, so Vercel can build just `frontend/` and the backend can be hosted anywhere.
- **SOLID:** *S* — each project has one reason to change (server rules vs. UI). *D* — the frontend depends on the HTTP contract (an abstraction), never on backend code. *I* — neither side carries the other's dependencies.
- **Trade-off to admit:** the contract is duplicated (zod schemas in `backend/src/contracts` and `frontend/src/api/schemas.ts`). Next step: generate types from OpenAPI or add a contract test.
- **Rejected:** npm-workspace monorepo with a shared package (cleaner reuse but couples build/deploy and complicates Vercel root setup).

## 3. API framework: Express 5
- **Why:** The most widely known Node framework, so you can explain every line live without framework magic. Express 5 forwards rejected promises from async handlers to the error middleware, so no try/catch in routes. Typing and validation come from our own small layers (zod `validate` middleware, typed DTOs from `packages/shared`), which makes the separation of concerns visible in the code.
- **SOLID:** *S* — each middleware does one thing (`validate`, `errorHandler`, `requestLogger`). *O* — new endpoint = new router mounted in `createApp`, no edits to existing routers. *D* — `createApp(container)` receives its services, so tests build the app with fakes via `supertest`.
- **Trade-off to admit:** no built-in schema validation or type inference like Fastify; we compensate with zod. Mention you chose familiarity and explicitness over raw speed.
- **Rejected:** Fastify (nicer built-ins but less familiar to explain live); NestJS (boilerplate heavy for 4–6 h); Express 4 (needs `express-async-errors` workaround).

## 4. Validation: zod
- **Why:** Runtime validation + inferred TS types from one definition; clear 400 messages.
- **SOLID:** *S* — validation is separate from business rules. *O* — extend a schema without changing handlers.
- **Rejected:** Manual `if` checks (scattered, untyped); class-validator (needs decorators/classes).

## 5. Database: PostgreSQL (Docker Compose)
- **Why:** Required. Gives us `SELECT … FOR UPDATE SKIP LOCKED`, partial unique indexes and transactions — exactly what the "never double-assign" rule needs.
- **SOLID:** *D* — concurrency guarantee lives in the DB, not in fragile app-level locks.
- **Rejected:** In-process mutex (breaks with >1 API instance); Redis lock (extra moving part, weaker than a DB constraint).

## 6. ORM: Prisma (+ `$queryRaw` for the locking query only)
- **Why:** You already know it (explainable live), typed client, migrations, easy seed. Raw SQL only where Prisma can't express `SKIP LOCKED`.
- **SOLID:** *D* + *I* — Prisma is hidden behind repository ports; domain never imports it. *L* — a fake repo can replace it in unit tests.
- **Rejected:** TypeORM (decorator coupling to domain); plain SQL everywhere (more boilerplate, but acceptable alternative — mention it).

## 7. Concurrency strategy: transaction + row lock + DB constraint (defence in depth)
- **Why:** (a) lock booking row, (b) `FOR UPDATE SKIP LOCKED` on available ambulances, (c) partial unique index as a final safety net. Second dispatcher gets next-nearest ambulance or a 409 — never a double booking.
- **SOLID:** *S* — `AssignmentService` owns one use-case. *D* — invariant enforced at the lowest layer so no caller can bypass it.
- **Rejected:** Optimistic "check then update" (race window); advisory locks (harder to reason about).

## 8. Status rules: transition table (state machine) in pure domain
- **Why:** `{ requested: ['assigned','cancelled'], … }` is data. Illegal move → one `InvalidTransitionError` → 409.
- **SOLID:** *O* — adding a status = add a table row. *S* — only rule is "is this move legal". *L* — all errors extend `DomainError` and map uniformly.
- **Rejected:** `switch` statements spread across handlers (violates O, duplicates rules).

## 9. Ambulance selection: Strategy function `selectAmbulance`
- **Why:** Pure function `(booking, candidates) → ambulance | null`; haversine nearest, ALS-first for critical. Trivial to unit test; swappable for road-distance later.
- **SOLID:** *O* — new rule (e.g. keep ALS free for non-critical) = new strategy, no edits to service. *S* — no DB, no HTTP inside.
- **Rejected:** Doing the sort in SQL (hides the business rule in a query, harder to test).

## 10. Events: queue port + SQS (LocalStack) adapter + in-memory adapter
- **Why:** The spec allows either. Port + two adapters shows DIP/LSP clearly; LocalStack in compose proves the real path; in-memory keeps tests fast and offline. Publish after commit; consumer is a separate process so notification failures never block dispatching (at-least-once delivery → consumer must be idempotent).
- **SOLID:** *D* — services depend on `EventPublisher`. *L* — adapters are fully substitutable (same contract test runs on both). *I* — publisher port has only `publish`.
- **Rejected:** Direct call to SMS inside the request (coupling, slow, hard to test); Kafka/RabbitMQ (not asked, heavy).
- **Known gap to mention:** transactional outbox would remove the "commit succeeded but publish failed" window.

## 11. Frontend: React 19 + Vite (SPA) + TanStack Query + Tailwind
- **Why:** A dispatcher board is an internal, logged-in, highly interactive screen — no SEO or SSR needed — so a Vite SPA is the simplest correct tool: instant HMR, tiny config, static build deployable anywhere. TanStack Query gives polling (`refetchInterval`), cache invalidation after mutations and error/loading states with little code. React 19 is the current stable React.
- **SOLID:** *S* — components: `Board`, `StatusColumn`, `BookingCard`, `CreateBookingForm`, `AmbulancePanel`, each one job; data fetching isolated in hooks. *D* — components depend on a typed `api-client`, not scattered `fetch` calls. *O* — a new status column = a config entry.
- **Rejected:** Next.js (SSR/routing add moving parts we don't need when the API is a separate Express server; the brief allows "React / Next.js"); CRA (deprecated); Redux (overkill); WebSockets/SSE (polling explicitly fine; list as next step).

## 12. Testing: Vitest (unit + integration with real Postgres)
- **Why:** Same TS tooling for both apps, fast. Domain = pure unit tests; assignment concurrency = integration test against compose Postgres (mocks can't prove locking).
- **SOLID:** *D* — pure domain needs zero mocks. *L* — one contract test suite run against both publisher adapters.
- **Rejected:** Jest (slower TS setup); mocking Prisma for concurrency (proves nothing).

## 13. Packaging: Docker Compose (postgres, localstack, api, worker, web)
- **Why:** "Start everything with one command" requirement; api and worker are separate services → matches the "separate consumer" requirement.
- **SOLID:** *S* — one container, one responsibility.

## Interview one-liners
- "Domain has no imports from Prisma/Express/AWS, so the business rules are unit-tested with no mocks."
- "Double assignment is prevented by a row lock *and* a partial unique index, and I proved it with a parallel test."
- "SQS and in-memory publishers sit behind one port; the same contract test passes for both."
