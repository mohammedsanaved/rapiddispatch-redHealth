import { memo } from "react";
import type { BookingDto, BookingStatus } from "../api/types";
import { PriorityBadge } from "./PriorityBadge";

const CANCELLABLE_STATUSES = new Set<BookingStatus>([
  "requested",
  "assigned",
  "en_route",
  "at_pickup",
]);

export interface BookingCardProps {
  booking: BookingDto;
  onAssign: (id: string) => void;
  onAdvance: (id: string) => void;
  onCancel: (id: string) => void;
  isMutating?: boolean;
  errorMessage?: string | null;
}

export const BookingCard = memo(function BookingCard({
  booking,
  onAssign,
  onAdvance,
  onCancel,
  isMutating = false,
  errorMessage = null,
}: BookingCardProps) {
  const canAssign = booking.status === "requested";
  const canAdvance =
    booking.status !== "requested" &&
    booking.status !== "completed" &&
    booking.status !== "cancelled";
  const canCancel = CANCELLABLE_STATUSES.has(booking.status);

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            {booking.patientName}
          </h3>
          <p className="text-xs text-slate-500">{booking.phone}</p>
        </div>
        <PriorityBadge priority={booking.priority} />
      </div>

      <p className="mt-2 text-xs font-medium text-slate-700">
        {booking.hospital}
      </p>

      {booking.ambulance && (
        <p className="mt-1 text-xs text-slate-600">
          Unit:{" "}
          <span className="font-mono font-semibold text-slate-800">
            {booking.ambulance.vehicleNumber}
          </span>{" "}
          ({booking.ambulance.type})
        </p>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="mt-2 rounded bg-red-50 px-2 py-1 text-xs text-red-700"
        >
          {errorMessage}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {canAssign && (
          <button
            type="button"
            disabled={isMutating}
            onClick={() => onAssign(booking.id)}
            className="rounded bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Assign
          </button>
        )}

        {canAdvance && (
          <button
            type="button"
            disabled={isMutating}
            onClick={() => onAdvance(booking.id)}
            className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Next status
          </button>
        )}

        {canCancel && (
          <button
            type="button"
            disabled={isMutating}
            onClick={() => onCancel(booking.id)}
            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>
    </article>
  );
});
