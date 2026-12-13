# Bug Fixes Log

Issues identified and fixed during backend and frontend audit.

---

## Backend

### 1. Race condition in `PATCH /bookings/:id/status` (`updateStatus`)
- **Symptom:** `BookingService.updateStatus` read the booking status before calling `bookingRepo.updateStatus`, and `PrismaBookingRepository.updateStatus` updated by `id` alone without checking `status = params.from` inside the transaction. Two concurrent `PATCH /bookings/:id/status` requests could both pass validation and write duplicate `BookingStatusEvent` rows or double-advance the booking.
- **Fix:** Updated `PrismaBookingRepository.updateStatus` (`backend/src/adapters/prisma-booking-repository.ts`) to use a compare-and-set `tx.booking.updateMany({ where: { id: params.id, status: params.from }, ... })` inside `$transaction`, throwing `InvalidTransitionError` (or `NotFoundError`) if `count === 0`. Added the matching `status !== params.from` guard in `InMemoryBookingRepository.updateStatus` (`backend/src/adapters/in-memory-repositories.ts`).

### 2. Wrong 409 error code when assigning a terminal (`completed`/`cancelled`) booking
- **Symptom:** Completed and cancelled bookings retain `ambulanceId` for audit history. `PrismaAssignmentRepository.assignAtomic` (and `InMemoryAssignmentRepository`) checked `booking.ambulanceId !== null` and threw `AlreadyAssignedError` (`ALREADY_ASSIGNED`) instead of `InvalidTransitionError` (`INVALID_TRANSITION`) when `POST /bookings/:id/assign` was called on a `completed` booking.
- **Fix:** Narrowed the `AlreadyAssignedError` check in `backend/src/adapters/prisma-assignment-repository.ts` and `backend/src/adapters/in-memory-repositories.ts` to active assigned statuses (`assigned`, `en_route`, `at_pickup`, `to_hospital`), allowing `assertCanMove(booking.status, "assigned")` to throw `InvalidTransitionError` for terminal statuses.
- **Regression test:** Added `POST /bookings/:id/assign returns INVALID_TRANSITION (409) for completed booking with ambulanceId` in `backend/src/routes/routes.test.ts`.

---

## Frontend

### 3. Unhandled promise rejection on booking creation failure (`CreateBookingForm`)
- **Symptom:** `onSubmit` in `frontend/src/components/CreateBookingForm.tsx` called `await createMutation.mutateAsync(data)` without a `try/catch`. When the API failed or was unreachable, `react-hook-form`'s `handleSubmit` left an unhandled promise rejection in the console.
- **Fix:** Wrapped `createMutation.mutateAsync(data)` in `try/catch` in `CreateBookingForm.tsx` so errors remain handled by `createMutation.error` and rendered via `ErrorBanner` without unhandled rejections.

### 4. Empty latitude/longitude inputs coerced to `0` (`CreateBookingSchema`)
- **Symptom:** Using `z.coerce.number()` in `frontend/src/api/schemas.ts` coerced empty string `""` inputs to `0`, which silently passed `min(-90).max(90)` / `min(-180).max(180)` validation instead of flagging a required field error.
- **Fix:** Replaced `z.coerce.number()` with a `requiredCoord` `z.preprocess` helper in `frontend/src/api/schemas.ts` that converts `""`, `null`, and `undefined` to `NaN` before numeric and range validation.
- **Regression test:** Added `frontend/src/api/schemas.test.ts` verifying empty coordinate strings are rejected while valid numeric strings pass.

### 5. `Unexpected token '<', "<!doctype "... is not valid JSON` when `VITE_API_URL` is unset in dev
- **Symptom:** When running `frontend` without a `.env` file, `import.meta.env.VITE_API_URL` was `undefined` (`API_BASE = ""`), causing `fetch("/bookings")` to hit the Vite dev server and receive `index.html` (`<!doctype html>...`) instead of the Express API.
- **Fix:**
  - Added `server.proxy` in `frontend/vite.config.ts` forwarding `/bookings`, `/ambulances`, `/health`, and `/reports` to `http://localhost:3001`.
  - Added `frontend/.env` (gitignored) with `VITE_API_URL=http://localhost:3001`.
  - Added a `content-type` and JSON parse guard in `frontend/src/api/api-client.ts` so non-JSON responses throw a clear `ApiError`.
- **Regression test:** Added `frontend/src/api/api-client.test.ts`.

---

## Integration Test Finding (Real Postgres)

### 6. `FOR UPDATE SKIP LOCKED` on all available ambulances starved concurrent dispatchers
- **Symptom:** Running `npm run test:int` (`10 parallel assigns vs 5 ambulances`) only fulfilled 2 of 5 possible assignments because locking *all* available rows in `SELECT ... WHERE status = 'available' FOR UPDATE SKIP LOCKED` caused concurrent transactions to see 0 unlocked rows.
- **Fix:** Added `rankAmbulances` in `backend/src/domain/ambulance-selector.ts` and updated `PrismaAssignmentRepository.assignAtomic` (`backend/src/adapters/prisma-assignment-repository.ts`) to lock only one candidate at a time (`WHERE id = $1 AND status = 'available' FOR UPDATE SKIP LOCKED`) in ranked order.
