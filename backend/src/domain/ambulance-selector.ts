import { haversineKm } from "./geo.js";

export type AmbulanceType = "ALS" | "BLS";
export type Priority = "critical" | "urgent" | "normal";

export interface AmbulanceCandidate {
  id: string;
  type: AmbulanceType;
  lat: number;
  lng: number;
}

export interface BookingLocation {
  priority: Priority;
  pickupLat: number;
  pickupLng: number;
}

/**
 * Pure ambulance ranking strategy:
 * - Critical bookings rank ALS units before BLS units.
 * - Within each tier (or all units for urgent/normal), sort by ascending haversine distance,
 *   breaking ties deterministically by ascending ambulance id.
 */
export function rankAmbulances<T extends AmbulanceCandidate>(
  booking: BookingLocation,
  available: readonly T[]
): T[] {
  if (available.length === 0) {
    return [];
  }

  const pickup = { lat: booking.pickupLat, lng: booking.pickupLng };

  const withMeta = available.map((candidate) => ({
    candidate,
    distance: haversineKm(pickup, { lat: candidate.lat, lng: candidate.lng }),
    tier: booking.priority === "critical" && candidate.type !== "ALS" ? 1 : 0,
  }));

  withMeta.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.distance !== b.distance) return a.distance - b.distance;
    return a.candidate.id < b.candidate.id
      ? -1
      : a.candidate.id > b.candidate.id
        ? 1
        : 0;
  });

  return withMeta.map((item) => item.candidate);
}

/**
 * Pure ambulance selection strategy:
 * - Critical bookings prefer the nearest ALS unit if any ALS is available, falling back to any unit.
 * - Urgent/normal bookings pick the nearest available unit regardless of type.
 * - Ties in distance are broken deterministically by ascending ambulance id.
 */
export function selectAmbulance<T extends AmbulanceCandidate>(
  booking: BookingLocation,
  available: readonly T[]
): T | null {
  return rankAmbulances(booking, available)[0] ?? null;
}
