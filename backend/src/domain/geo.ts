export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Computes great-circle distance in kilometers between two coordinates using the Haversine formula. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Estimates travel time in minutes from straight-line distance assuming average speed (default 40 km/h). */
export function estimateEtaMinutes(
  distanceKm: number,
  speedKmh = 40
): number {
  if (distanceKm <= 0) return 1;
  return Math.max(1, Math.round((distanceKm / speedKmh) * 60));
}
