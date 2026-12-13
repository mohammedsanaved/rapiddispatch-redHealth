# RapidDispatch — Implementation Plan (4–6 h)

Target: ~5.5 h of focused work, 10 clean commits minimum (history is graded).

## Repo layout (two separate projects)
```
rapiddispatch/
├─ docker-compose.yml          # postgres, localstack, backend, worker, frontend
├─ backend/                    # Node.js + Express 5 + TypeScript + Prisma
│  ├─ package.json  tsconfig.json  Dockerfile  .env.example
│  ├─ prisma/{schema.prisma,seed.ts}
│  └─ src/
│     ├─ domain/               # PURE: status-machine, geo, ambulance-selector, errors
│     ├─ contracts/            # zod schemas + DTO types (the API contract)
│     ├─ ports/                # BookingRepository, AmbulanceRepository, EventPublisher, Clock
│     ├─ adapters/             # prisma repos, sqs publisher, in-memory publisher
│     ├─ services/             # BookingService, AssignmentService
│     ├─ routes/               # express routers (thin)
│     ├─ middleware/           # validate(schema), errorHandler
│     ├─ worker/               # notification consumer (SQS poller)
│     ├─ app.ts                # createApp(container) — no listen()
│     ├─ container.ts          # wiring of ports → adapters
│     └─ server.ts
├─ frontend/                   # React 19 + Vite + TypeScript (SPA)
│  ├─ package.json  tsconfig.json  vite.config.ts  Dockerfile  vercel.json  .env.example
│  └─ src/
│     ├─ api/                  # api-client.ts, schemas.ts (mirror of contract), types.ts
│     ├─ hooks/                # useBookings, useAmbulances, mutations
│     ├─ components/           # Board, StatusColumn, BookingCard, CreateBookingForm, AmbulancePanel…
│     ├─ App.tsx  main.tsx
└─ docs/                       # plan, decisions, AI usage
```

## Phase 0 — Scaffold (20 min) · commit `chore: scaffold backend and frontend`
- `backend/`: `npm init`, TypeScript strict (+ `noUncheckedIndexedAccess`), `tsx` for dev, vitest, eslint.
- `frontend/`: `npm create vite@latest frontend -- --template react-ts` (React 19), strict TS, Tailwind, vitest + testing-library.
- Root: `docker-compose.yml` (postgres:16, localstack/sqs with healthchecks), `.gitignore`, `.env.example` in each project.
- Dev ports: backend `3001`, frontend `5173`; backend CORS allows the frontend origin from env.

## Phase 1 — Pure domain, test-first (45 min) · `feat(domain): ...`
- `status-machine.ts`: transition table `requested→assigned→en_route→at_pickup→to_hospital→completed`; `cancelled` allowed from any status BEFORE `to_hospital`. `nextStatus(current)` and `assertCanMove(from,to)` throw `InvalidTransitionError` (→409).
- `geo.ts`: haversine distance (km).
- `ambulance-selector.ts`: `selectAmbulance(booking, available[])` — critical ⇒ nearest ALS if any ALS free, else nearest any; otherwise nearest any. Returns `null` if none.
- Tests: every legal move, every illegal move (skips, backwards, from terminal), cancel boundary (`at_pickup` ok, `to_hospital` rejected), ALS-for-critical, ALS-busy fallback, tie-break by id, empty list.

## Phase 2 — Database (30 min) · `feat(db): ...`
- Prisma models: `Ambulance`, `Booking`, `BookingStatusEvent` (history: from, to, at).
- **Backstop constraint** (raw SQL in migration): partial unique index so one ambulance can't hold two active bookings:
  `CREATE UNIQUE INDEX one_active_booking_per_ambulance ON "Booking"("ambulanceId") WHERE status IN ('assigned','en_route','at_pickup','to_hospital');`
- Seed ≥ 12 ambulances (mix BLS/ALS) around Hyderabad: Secunderabad (17.4399,78.4983), HITEC City (17.4435,78.3772), Gachibowli (17.4401,78.3489), Banjara Hills (17.4126,78.4482), Madhapur (17.4486,78.3908), Kukatpally (17.4948,78.3996), LB Nagar (17.3457,78.5522), Charminar (17.3616,78.4747), Uppal (17.4058,78.5591), Begumpet (17.4440,78.4676), Jubilee Hills (17.4325,78.4070), Mehdipatnam (17.3950,78.4350). Plate format `TS09-AMB-001`.

## Phase 3 — REST API (60 min) · `feat(api): ...`
- Express 5 + `zod` validation via a `validate(schema)` middleware (schemas from `backend/src/contracts`). One central 4-arg error middleware maps: validation→400, not found→404, invalid transition/no ambulance/already assigned→409.
- Endpoints exactly as spec: `POST/GET /bookings`, `GET /bookings/:id` (with history), `POST /bookings/:id/assign`, `PATCH /bookings/:id/status`, `GET /ambulances`.
- `GET /bookings?status=&priority=&page=&pageSize=` → `{ items, page, pageSize, total }`.
- `PATCH /bookings/:id/status` body optional: empty = advance to next; `{ "status": "cancelled" }` = cancel.
- Completed/cancelled ⇒ ambulance back to `available` in the SAME transaction.
- Route tests with `supertest` against the app factory `createApp(container)` (no listening port needed).

## Phase 4 — Concurrency-safe assignment (30 min) · `feat(assign): ...`
- One transaction: (1) lock booking row `FOR UPDATE`, require `requested`; (2) `SELECT ... FROM "Ambulance" WHERE status='available' FOR UPDATE SKIP LOCKED`; (3) pick via pure `selectAmbulance`; (4) set ambulance `busy`, booking `assigned`, write history row; commit.
- Why SKIP LOCKED: second dispatcher doesn't wait or double-book — gets the next-nearest free unit.
- **Integration test**: 2 bookings + 1 ambulance, `Promise.all` two assigns → exactly one 200, one 409. Also 10 parallel assigns vs 5 ambulances → 5 succeed, no duplicates.

## Phase 5 — Events (40 min) · `feat(events): ...`
- Port `EventPublisher.publish(event)`; adapters: `SqsEventPublisher` (LocalStack) and `InMemoryEventPublisher` (tests).
- Publish `booking.assigned` / `booking.completed` AFTER commit.
- `worker/` long-polls SQS, deletes message on success, logs `SMS to +91XXXXXXXXXX: ...`. Separate process/container.
- Test: service publishes correct event (in-memory); consumer formats SMS (pure function).

## Phase 6 — Dispatcher UI, React 19 + Vite (60 min) · `feat(frontend): ...`
- React 19 + Vite SPA, Tailwind, TanStack Query (`refetchInterval: 3000`), react-hook-form + zod (`src/api/schemas.ts`).
- Board: columns per status, cards sorted critical → urgent → normal (then oldest first); colour-coded priority badge.
- `CreateBookingForm` (hospital dropdown of made-up hospitals; lat/lng inputs + "use sample location" button).
- Card actions: **Assign**, **Next status**, **Cancel**; server errors shown inline (display API `message`).
- Ambulance side panel (status, type). Loading / empty / API-down states.
- `VITE_API_URL` env var; all calls through `src/api/api-client.ts`.

## Phase 7 — Bonus, cheap wins (30 min) · pick in this order
1. `GET /reports/daily-summary` (bookings per status + avg requested→at_pickup, from history table).
2. ETA on assign: `distanceKm / 40 km/h`, returned in assign response + event.
3. Deploy `frontend/` to Vercel as a static SPA (root dir `frontend`, `VITE_API_URL`, SPA rewrite in `vercel.json`) — only if the backend has a public URL; otherwise skip and say so.
4. Lambda consumer — **README "next steps" only**, don't build.

## Phase 8 — Docs & polish (30 min) · `docs: ...`
- README: one-command run, architecture diagram (ASCII), API table, design decisions (link TECH_DECISIONS.md), queue choice explanation, test commands, **known gaps / next steps** (outbox pattern, auth, real road ETA, websockets/SSE, idempotency keys).
- `docs/AI_USAGE.md` → condense into the 5–10 line note. Be specific about corrections.
- Optional: 2-min screen recording (create → assign → advance → complete → SMS log).

## Definition of done
- [ ] `docker compose up` starts everything; seed runs automatically
- [ ] `npm test` green; includes status rules + assignment + concurrency
- [ ] `npm run typecheck` clean, strict on
- [ ] 10+ meaningful commits, no squash
- [ ] README + AI note + known gaps
- [ ] I can explain every file without looking

## Suggested timeline (deadline Mon 14 Dec EOD IST)
- Fri 11 Dec evening: Phases 0–2
- Sat 12 Dec: Phases 3–6
- Sun 13 Dec: Phase 7–8, fresh-clone test, review-call rehearsal
- Mon 14 Dec morning: buffer + submit (don't wait for EOD)
