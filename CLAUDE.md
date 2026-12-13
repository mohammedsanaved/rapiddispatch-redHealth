# RapidDispatch — project rules for Claude Code

Take-home for RED.Health (SDE 1 Full Stack). Deadline: Mon 14 Dec 2026 EOD IST.
Goal: clean, working CORE features that I can explain line by line in a 45-min review call.

## Stack (decided — see docs/TECH_DECISIONS.md)
- Two independent projects in separate folders (no workspaces): `backend/` (Node.js + Express 5 + Prisma) and `frontend/` (React 19 + Vite + TypeScript SPA). Each has its own `package.json`, `tsconfig.json` (strict) and tests. They talk only over the HTTP contract.
- PostgreSQL 16 + LocalStack (SQS) via `docker compose up`
- Vitest for tests. TypeScript `strict: true` everywhere. No `any`.

## Architecture rules (SOLID)
- Layers: `routes → services → (domain + ports) ← adapters`. Routes never contain business logic.
- Domain (`backend/src/domain`) is PURE: no Prisma, no Express, no AWS imports. Unit-testable with zero mocks.
- Frontend never imports backend code; the API contract lives in `backend/src/contracts` (zod) and is mirrored in `frontend/src/api/schemas.ts`. Change both together and say so in the commit.
- Anything external (DB, queue, clock) is a PORT (interface) with an adapter. Services receive ports via constructor.
- Assignment strategy and status transitions are data/strategy objects, not if/else chains.

## Working rules
1. Read `docs/IMPLEMENTATION_PLAN.md`; work ONE phase at a time; stop after each phase and summarise.
2. Domain code is test-first (write failing test → implement → green).
3. One small commit per logical step, conventional commits (`feat:`, `test:`, `fix:`, `docs:`, `chore:`). Never squash.
4. After each phase append to `docs/AI_USAGE.md`: what you generated, what I corrected (be honest — it is submitted).
5. Ask before adding any dependency not listed in the plan.
6. Made-up data only. No real patient info.
7. Explain non-obvious code in short comments — I must be able to explain every line live.

## Commands (fill in as created)
- `docker compose up -d` · `cd backend && npm run dev|test|typecheck|seed` · `cd frontend && npm run dev|test|typecheck|build`
