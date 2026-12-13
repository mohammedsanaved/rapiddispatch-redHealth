import { describe, expect, it } from "vitest";
import { CreateBookingSchema } from "./schemas";

describe("CreateBookingSchema", () => {
  it("rejects empty coordinate strings instead of coercing them to 0", () => {
    const result = CreateBookingSchema.safeParse({
      patientName: "Aarav",
      phone: "+919876543210",
      hospital: "Apollo Jubilee Hills",
      pickupLat: "",
      pickupLng: "",
      priority: "urgent",
    });

    expect(result.success).toBe(false);
  });

  it("accepts valid numeric coordinate strings", () => {
    const result = CreateBookingSchema.safeParse({
      patientName: "Aarav",
      phone: "+919876543210",
      hospital: "Apollo Jubilee Hills",
      pickupLat: "17.4435",
      pickupLng: "78.3772",
      priority: "urgent",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.pickupLat).toBe(17.4435);
      expect(result.data.pickupLng).toBe(78.3772);
    }
  });
});
