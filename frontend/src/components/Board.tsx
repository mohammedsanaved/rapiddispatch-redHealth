import { useCallback, useMemo, useState } from "react";
import type { BookingDto, BookingStatus, Priority } from "../api/types";
import {
  useAdvanceStatus,
  useAssignBooking,
  useBookings,
  useCancelBooking,
} from "../hooks/use-dispatch";
import { ErrorBanner } from "./ErrorBanner";
import { StatusColumn } from "./StatusColumn";

const ACTIVE_COLUMNS: ReadonlyArray<{ status: BookingStatus; label: string }> = [
  { status: "requested", label: "Requested" },
  { status: "assigned", label: "Assigned" },
  { status: "en_route", label: "En Route" },
  { status: "at_pickup", label: "At Pickup" },
  { status: "to_hospital", label: "To Hospital" },
];

const PRIORITY_RANK: Record<Priority, number> = {
  critical: 0,
  urgent: 1,
  normal: 2,
};

function compareBookings(a: BookingDto, b: BookingDto): number {
  const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (rankDiff !== 0) return rankDiff;
  // ISO-8601 UTC strings compare chronologically without allocating Date objects per comparison.
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
}

export function Board() {
  const { data, isLoading, isError, error } = useBookings();
  const { mutateAsync: assignAsync } = useAssignBooking();
  const { mutateAsync: advanceAsync } = useAdvanceStatus();
  const { mutateAsync: cancelAsync } = useCancelBooking();

  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [errorsById, setErrorsById] = useState<Record<string, string>>({});

  const runCardMutation = useCallback(
    async (id: string, action: (bookingId: string) => Promise<BookingDto>) => {
      setMutatingId(id);
      setErrorsById((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
      try {
        await action(id);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to update booking";
        setErrorsById((prev) => ({ ...prev, [id]: message }));
      } finally {
        setMutatingId(null);
      }
    },
    []
  );

  const handleAssign = useCallback(
    (id: string) => {
      void runCardMutation(id, assignAsync);
    },
    [runCardMutation, assignAsync]
  );

  const handleAdvance = useCallback(
    (id: string) => {
      void runCardMutation(id, advanceAsync);
    },
    [runCardMutation, advanceAsync]
  );

  const handleCancel = useCallback(
    (id: string) => {
      void runCardMutation(id, cancelAsync);
    },
    [runCardMutation, cancelAsync]
  );

  const groupedByStatus = useMemo(() => {
    const grouped: Record<string, BookingDto[]> = {};
    for (const col of ACTIVE_COLUMNS) {
      grouped[col.status] = [];
    }
    for (const item of data?.items ?? []) {
      const bucket = grouped[item.status];
      if (bucket) {
        bucket.push(item);
      }
    }
    for (const col of ACTIVE_COLUMNS) {
      grouped[col.status]?.sort(compareBookings);
    }
    return grouped;
  }, [data?.items]);

  if (isLoading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading dispatch board...
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorBanner
        message={
          error instanceof Error
            ? `Unable to reach dispatch API: ${error.message}`
            : "Unable to reach dispatch API"
        }
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 gap-3 overflow-x-auto pb-1 thin-scrollbar">
      {ACTIVE_COLUMNS.map((col) => (
        <StatusColumn
          key={col.status}
          title={col.label}
          bookings={groupedByStatus[col.status] ?? []}
          mutatingId={mutatingId}
          errorsById={errorsById}
          onAssign={handleAssign}
          onAdvance={handleAdvance}
          onCancel={handleCancel}
        />
      ))}
    </div>
  );
}
