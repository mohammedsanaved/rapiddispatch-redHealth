import { describe, expect, it } from "vitest";
import {
  selectAmbulance,
  type AmbulanceCandidate,
  type BookingLocation,
} from "./ambulance-selector.js";

describe("selectAmbulance", () => {
  const pickup: BookingLocation = {
    priority: "normal",
    pickupLat: 17.4435,
    pickupLng: 78.3772, // HITEC City
  };

  it("returns null when no ambulances are available", () => {
    expect(selectAmbulance(pickup, [])).toBeNull();
  });

  it("selects the nearest ambulance for normal/urgent bookings regardless of type", () => {
    const blsNear: AmbulanceCandidate = {
      id: "amb-1",
      type: "BLS",
      lat: 17.4486,
      lng: 78.3908, // Madhapur (~1.5 km)
    };
    const alsFar: AmbulanceCandidate = {
      id: "amb-2",
      type: "ALS",
      lat: 17.4399,
      lng: 78.4983, // Secunderabad (~13 km)
    };

    expect(selectAmbulance(pickup, [alsFar, blsNear])?.id).toBe("amb-1");
    expect(
      selectAmbulance({ ...pickup, priority: "urgent" }, [alsFar, blsNear])?.id
    ).toBe("amb-1");
  });

  it("prefers nearest ALS for critical bookings even when a BLS is closer", () => {
    const blsNear: AmbulanceCandidate = {
      id: "amb-bls-near",
      type: "BLS",
      lat: 17.444,
      lng: 78.378,
    };
    const alsMedium: AmbulanceCandidate = {
      id: "amb-als-med",
      type: "ALS",
      lat: 17.4401,
      lng: 78.3489, // Gachibowli (~3 km)
    };
    const alsFar: AmbulanceCandidate = {
      id: "amb-als-far",
      type: "ALS",
      lat: 17.4399,
      lng: 78.4983, // Secunderabad (~13 km)
    };

    const chosen = selectAmbulance(
      { ...pickup, priority: "critical" },
      [blsNear, alsFar, alsMedium]
    );
    expect(chosen?.id).toBe("amb-als-med");
  });

  it("falls back to nearest BLS for critical bookings when no ALS is available", () => {
    const blsNear: AmbulanceCandidate = {
      id: "amb-bls-1",
      type: "BLS",
      lat: 17.4486,
      lng: 78.3908,
    };
    const blsFar: AmbulanceCandidate = {
      id: "amb-bls-2",
      type: "BLS",
      lat: 17.4399,
      lng: 78.4983,
    };

    const chosen = selectAmbulance(
      { ...pickup, priority: "critical" },
      [blsFar, blsNear]
    );
    expect(chosen?.id).toBe("amb-bls-1");
  });

  it("breaks distance ties deterministically by id", () => {
    const a: AmbulanceCandidate = {
      id: "amb-a",
      type: "BLS",
      lat: 17.4486,
      lng: 78.3908,
    };
    const b: AmbulanceCandidate = {
      id: "amb-b",
      type: "BLS",
      lat: 17.4486,
      lng: 78.3908,
    };

    expect(selectAmbulance(pickup, [b, a])?.id).toBe("amb-a");
    expect(selectAmbulance(pickup, [a, b])?.id).toBe("amb-a");
  });
});
