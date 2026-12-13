import type { BookingDto } from "../api/types";
import { BookingCard } from "./BookingCard";

export interface StatusColumnProps {
  title: string;
  bookings: BookingDto[];
  mutatingId: string | null;
  errorsById: Record<string, string>;
  onAssign: (id: string) => void;
  onAdvance: (id: string) => void;
  onCancel: (id: string) => void;
}

export function StatusColumn({
  title,
  bookings,
  mutatingId,
  errorsById,
  onAssign,
  onAdvance,
  onCancel,
}: StatusColumnProps) {
  return (
    <section className="flex h-full min-h-0 min-w-[530px] flex-1 flex-col rounded-lg border border-slate-200 bg-slate-100/80 p-3 xl:min-w-0">
      <header className="mb-3 flex shrink-0 items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
          {title}
        </h2>
        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
          {bookings.length}
        </span>
      </header>

      <div className="flex flex-1 min-h-0 flex-col gap-2.5 overflow-y-auto pr-1 thin-scrollbar">
        {bookings.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">No bookings</p>
        ) : (
          bookings.map((b) => (
            <BookingCard
              key={b.id}
              booking={b}
              isMutating={mutatingId === b.id}
              errorMessage={errorsById[b.id] ?? null}
              onAssign={onAssign}
              onAdvance={onAdvance}
              onCancel={onCancel}
            />
          ))
        )}
      </div>
    </section>
  );
}
