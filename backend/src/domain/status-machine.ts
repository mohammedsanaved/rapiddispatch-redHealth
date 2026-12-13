import { InvalidTransitionError } from "./errors.js";

export const ALL_STATUSES = [
  "requested",
  "assigned",
  "en_route",
  "at_pickup",
  "to_hospital",
  "completed",
  "cancelled",
] as const;

export type BookingStatus = (typeof ALL_STATUSES)[number];

/**
 * Allowed state transitions represented as data (Open/Closed Principle).
 * Cancellation is allowed only before the patient is en route to the hospital.
 */
export const TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  requested: ["assigned", "cancelled"],
  assigned: ["en_route", "cancelled"],
  en_route: ["at_pickup", "cancelled"],
  at_pickup: ["to_hospital", "cancelled"],
  to_hospital: ["completed"],
  completed: [],
  cancelled: [],
};

/** Validates that a transition from `from` to `to` is permitted; throws InvalidTransitionError otherwise. */
export function assertCanMove(from: BookingStatus, to: BookingStatus): void {
  if (!TRANSITIONS[from].includes(to)) {
    throw new InvalidTransitionError(from, to);
  }
}

/** Returns the single forward step from `current`, or throws InvalidTransitionError for terminal statuses. */
export function nextStatus(current: BookingStatus): BookingStatus {
  const forward = TRANSITIONS[current].find((s) => s !== "cancelled");
  if (!forward) {
    throw new InvalidTransitionError(current);
  }
  return forward;
}

/** Returns true when moving to `status` frees the assigned ambulance back to available. */
export function releasesAmbulance(status: BookingStatus): boolean {
  return status === "completed" || status === "cancelled";
}
