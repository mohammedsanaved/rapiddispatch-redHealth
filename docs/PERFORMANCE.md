# Dispatcher Board Layout & Rendering Performance

## Problem
Previously, the RapidDispatch board rendered as a standard document-flow page:
- Long lists of active bookings or fleet ambulances pushed the page past `100vh`, causing whole-page vertical scrolling.
- Scrolling down to inspect lower cards hid the top header and `New Booking` form.
- Fixed-width (`w-72`) Kanban columns overflowed horizontally on standard desktop screens, cutting off rightmost columns.

## Solution: 100vh Viewport-Locked Layout
1. **Outer Viewport Lock (`App.tsx`)**:
   - Root container uses `flex h-screen flex-col overflow-hidden`.
   - Top header and `CreateBookingForm` use `shrink-0` so they stay pinned and immediately accessible at all times.
2. **Nested Flex/Grid Constraints (`App.tsx`, `Board.tsx`)**:
   - Main workspace uses `flex-1 min-h-0` and `grid flex-1 min-h-0 ... xl:grid-cols-[minmax(0,1fr)_280px]`.
   - `min-h-0` overrides the CSS Flexbox/Grid default (`min-height: auto`), allowing nested containers to shrink to the exact remaining viewport height instead of expanding to fit content.
   - `minmax(0, 1fr)` prevents wide board content from blowing out the horizontal grid track.
3. **Independent Vertical Scroll Containers (`StatusColumn.tsx`, `AmbulancePanel.tsx`)**:
   - Each `StatusColumn` uses `flex h-full min-h-0 flex-col` with a pinned `shrink-0` header and an independent `flex-1 min-h-0 overflow-y-auto` card list.
   - `AmbulancePanel` uses `flex h-full min-h-0 flex-col` with a pinned `shrink-0` `"Fleet Status"` heading and an independent `flex-1 min-h-0 overflow-y-auto` unit list.
   - On `xl`+ viewports, columns use `xl:min-w-0 flex-1` so all 5 active status columns fit cleanly side-by-side; on narrower viewports they keep `min-w-[230px]` with horizontal scrolling on the board wrapper.
4. **Thin Scrollbars (`index.css`)**:
   - Added `.thin-scrollbar` (`scrollbar-width: thin` + subtle WebKit scrollbar styling) so nested scrollbars remain unobtrusive.

## Performance Benefits
- **Isolated scroll & paint layers:** Scrolling one Kanban column or the Fleet Status sidebar only repaints that container's composited layer rather than triggering full-document scroll/layout invalidation.
- **Bounded DOM geometry during 3s polling:** Because each column and the sidebar have fixed viewport-relative heights (`h-full min-h-0`), 3-second TanStack Query background refetches that add/remove cards inside one column do not shift the header, booking form, or neighboring columns (zero layout thrashing across unrelated regions).
- **Zero horizontal page overflow:** `minmax(0, 1fr)` + `xl:min-w-0` eliminates horizontal page-level scrollbars on desktop viewports.

---

## Code, Caching & Query Performance Optimizations

1. **Memoized Column Grouping & Sorting (`frontend/src/components/Board.tsx`, `BookingCard.tsx`)**:
   - `Board` groups and sorts active bookings into status buckets inside `useMemo(..., [data?.items])` using direct ISO-8601 string comparison instead of allocating `Date` objects on every sort comparison.
   - Action callbacks (`handleAssign`, `handleAdvance`, `handleCancel`) are stabilized with `useCallback`, and `BookingCard` is wrapped in `React.memo` so updating one card does not re-render unaffected cards.
2. **Polling & Cache Tuning (`frontend/src/hooks/use-dispatch.ts`)**:
   - `useBookings()` and `useAmbulances()` set `staleTime: 2000` and `refetchIntervalInBackground: false`, preventing redundant refetches on window focus and pausing background polling when the tab is hidden.
3. **Optimistic UI Updates (`frontend/src/hooks/use-dispatch.ts`)**:
   - `useAdvanceStatus()` and `useCancelBooking()` optimistically update the `["bookings"]` cache in `onMutate`, roll back to the snapshot in `onError` if the server rejects (e.g., `409 INVALID_TRANSITION`), and reconcile with server state in `onSettled`.
4. **Conditional `COUNT(*)` Skip (`backend/src/adapters/prisma-booking-repository.ts`)**:
   - `PrismaBookingRepository.findMany` skips the extra `prisma.booking.count({ where })` query whenever `page === 1 && rows.length < filter.pageSize`, cutting DB queries in half for normal board polls.
5. **SQL Aggregate for Daily Summary (`backend/src/adapters/prisma-report-repository.ts`)**:
   - `PrismaReportRepository.getDailySummary` computes `AVG(EXTRACT(EPOCH FROM (e_pickup."at" - e_req."at")) / 60.0)` directly in PostgreSQL instead of loading all booking status events into Node.js memory.
6. **Inline Form Validation (`frontend/src/components/CreateBookingForm.tsx`)**:
   - Configured `react-hook-form` with `mode: "onTouched"` and `reValidateMode: "onChange"` (with `aria-invalid` and `role="alert"`) so validation feedback appears immediately on blur/edit without waiting for form submission.
