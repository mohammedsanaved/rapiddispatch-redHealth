import { describe, expect, it } from "vitest";
import { buildSmsText } from "./sms-formatter.js";

describe("buildSmsText", () => {
  it("formats booking.assigned with ETA when provided", () => {
    const text = buildSmsText({
      type: "booking.assigned",
      eventId: "evt-1",
      bookingId: "bk-1",
      patientName: "Aarav",
      phone: "+919876543210",
      ambulanceVehicleNumber: "TS09-AMB-001",
      occurredAt: "2026-12-12T10:00:00.000Z",
      etaMinutes: 7.4,
    });

    expect(text).toBe(
      "RapidDispatch: Ambulance TS09-AMB-001 assigned for Aarav. Estimated arrival: 7 min."
    );
  });

  it("formats booking.assigned without ETA", () => {
    const text = buildSmsText({
      type: "booking.assigned",
      eventId: "evt-1",
      bookingId: "bk-1",
      patientName: "Aarav",
      phone: "+919876543210",
      ambulanceVehicleNumber: "TS09-AMB-001",
      occurredAt: "2026-12-12T10:00:00.000Z",
    });

    expect(text).toBe(
      "RapidDispatch: Ambulance TS09-AMB-001 assigned for Aarav."
    );
  });

  it("formats booking.completed", () => {
    const text = buildSmsText({
      type: "booking.completed",
      eventId: "evt-2",
      bookingId: "bk-1",
      patientName: "Aarav",
      phone: "+919876543210",
      ambulanceVehicleNumber: "TS09-AMB-001",
      occurredAt: "2026-12-12T10:30:00.000Z",
    });

    expect(text).toBe(
      "RapidDispatch: Trip completed for Aarav by ambulance TS09-AMB-001."
    );
  });
});
