import { describe, expect, it } from "vitest";
import { estimateEtaMinutes, haversineKm } from "./geo.js";

describe("haversineKm", () => {
  it("returns 0 for identical coordinates", () => {
    const point = { lat: 17.4435, lng: 78.3772 };
    expect(haversineKm(point, point)).toBe(0);
  });

  it("computes approximate distance between HITEC City and Secunderabad (~12-14 km)", () => {
    const hitec = { lat: 17.4435, lng: 78.3772 };
    const secunderabad = { lat: 17.4399, lng: 78.4983 };
    const dist = haversineKm(hitec, secunderabad);
    expect(dist).toBeGreaterThan(12);
    expect(dist).toBeLessThan(14);
  });

  it("is symmetric", () => {
    const a = { lat: 17.4126, lng: 78.4482 };
    const b = { lat: 17.3616, lng: 78.4747 };
    expect(haversineKm(a, b)).toBeCloseTo(haversineKm(b, a), 10);
  });
});

describe("estimateEtaMinutes", () => {
  it("computes minutes at 40 km/h with a 1-minute minimum", () => {
    expect(estimateEtaMinutes(20)).toBe(30);
    expect(estimateEtaMinutes(0)).toBe(1);
    expect(estimateEtaMinutes(0.2)).toBe(1);
  });
});
