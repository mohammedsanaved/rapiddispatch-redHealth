import type { DomainEvent } from "../ports/index.js";

/** Formats a user-facing SMS message from a booking domain event (pure function). */
export function buildSmsText(event: DomainEvent): string {
  switch (event.type) {
    case "booking.assigned": {
      const eta = event.etaMinutes
        ? ` Estimated arrival: ${Math.round(event.etaMinutes)} min.`
        : "";
      return `RapidDispatch: Ambulance ${event.ambulanceVehicleNumber} assigned for ${event.patientName}.${eta}`;
    }
    case "booking.completed":
      return `RapidDispatch: Trip completed for ${event.patientName} by ambulance ${event.ambulanceVehicleNumber}.`;
  }
}
