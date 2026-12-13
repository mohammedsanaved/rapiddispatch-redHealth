import { describe, expect, it } from "vitest";
import { InvalidTransitionError } from "./errors.js";
import {
  ALL_STATUSES,
  assertCanMove,
  nextStatus,
  releasesAmbulance,
  type BookingStatus,
} from "./status-machine.js";

describe("status-machine", () => {
  const forwardChain: BookingStatus[] = [
    "requested",
    "assigned",
    "en_route",
    "at_pickup",
    "to_hospital",
    "completed",
  ];

  it("allows every legal forward transition in order", () => {
    for (let i = 0; i < forwardChain.length - 1; i++) {
      const from = forwardChain[i]!;
      const to = forwardChain[i + 1]!;
      expect(() => assertCanMove(from, to)).not.toThrow();
      expect(nextStatus(from)).toBe(to);
    }
  });

  it("allows cancelling from requested, assigned, en_route, and at_pickup", () => {
    const cancellable: BookingStatus[] = [
      "requested",
      "assigned",
      "en_route",
      "at_pickup",
    ];
    for (const status of cancellable) {
      expect(() => assertCanMove(status, "cancelled")).not.toThrow();
    }
  });

  it("rejects cancel once booking is to_hospital, completed, or cancelled", () => {
    expect(() => assertCanMove("to_hospital", "cancelled")).toThrow(
      InvalidTransitionError
    );
    expect(() => assertCanMove("completed", "cancelled")).toThrow(
      InvalidTransitionError
    );
    expect(() => assertCanMove("cancelled", "cancelled")).toThrow(
      InvalidTransitionError
    );
  });

  it("rejects every illegal move (skips, backwards, self, from terminal)", () => {
    const legal = new Set<string>([
      "requested->assigned",
      "requested->cancelled",
      "assigned->en_route",
      "assigned->cancelled",
      "en_route->at_pickup",
      "en_route->cancelled",
      "at_pickup->to_hospital",
      "at_pickup->cancelled",
      "to_hospital->completed",
    ]);

    for (const from of ALL_STATUSES) {
      for (const to of ALL_STATUSES) {
        if (!legal.has(`${from}->${to}`)) {
          expect(() => assertCanMove(from, to)).toThrow(InvalidTransitionError);
        }
      }
    }
  });

  it("throws InvalidTransitionError when calling nextStatus on terminal states", () => {
    expect(() => nextStatus("completed")).toThrow(InvalidTransitionError);
    expect(() => nextStatus("cancelled")).toThrow(InvalidTransitionError);
  });

  it("releases ambulance only on completed or cancelled", () => {
    expect(releasesAmbulance("completed")).toBe(true);
    expect(releasesAmbulance("cancelled")).toBe(true);
    expect(releasesAmbulance("requested")).toBe(false);
    expect(releasesAmbulance("assigned")).toBe(false);
    expect(releasesAmbulance("en_route")).toBe(false);
    expect(releasesAmbulance("at_pickup")).toBe(false);
    expect(releasesAmbulance("to_hospital")).toBe(false);
  });
});
