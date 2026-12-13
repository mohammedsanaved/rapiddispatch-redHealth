import type { Priority } from "../api/types";

const STYLES: Record<Priority, string> = {
  critical: "bg-red-100 text-red-800 border-red-300",
  urgent: "bg-amber-100 text-amber-800 border-amber-300",
  normal: "bg-sky-100 text-sky-800 border-sky-300",
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${STYLES[priority]}`}
    >
      {priority}
    </span>
  );
}
