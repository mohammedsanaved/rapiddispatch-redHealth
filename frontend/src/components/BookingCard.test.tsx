import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import type { BookingDto } from "../api/types";
import { BookingCard } from "./BookingCard";

function makeBooking(overrides: Partial<BookingDto> = {}): BookingDto {
  return {
    id: "bk-1",
    patientName: "Aarav Sharma",
    phone: "+919876543210",
    hospital: "Apollo Jubilee Hills",
    pickupLat: 17.4325,
    pickupLng: 78.407,
    priority: "critical",
    status: "requested",
    ambulanceId: null,
    ambulance: null,
    createdAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-12T10:00:00.000Z",
    ...overrides,
  };
}

describe("BookingCard", () => {
  it("shows Assign and Cancel (not Next status) when status is requested", () => {
    const onAssign = vi.fn();
    render(
      <BookingCard
        booking={makeBooking({ status: "requested" })}
        onAssign={onAssign}
        onAdvance={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    const assignBtn = screen.getByRole("button", { name: "Assign" });
    expect(assignBtn).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Next status" })
    ).not.toBeInTheDocument();

    fireEvent.click(assignBtn);
    expect(onAssign).toHaveBeenCalledWith("bk-1");
  });

  it("shows Next status and Cancel when status is assigned, en_route, or at_pickup", () => {
    for (const status of ["assigned", "en_route", "at_pickup"] as const) {
      const { unmount } = render(
        <BookingCard
          booking={makeBooking({ status })}
          onAssign={vi.fn()}
          onAdvance={vi.fn()}
          onCancel={vi.fn()}
        />
      );

      expect(
        screen.queryByRole("button", { name: "Assign" })
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Next status" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Cancel" })
      ).toBeInTheDocument();
      unmount();
    }
  });

  it("hides Cancel once status reaches to_hospital", () => {
    render(
      <BookingCard
        booking={makeBooking({ status: "to_hospital" })}
        onAssign={vi.fn()}
        onAdvance={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(
      screen.getByRole("button", { name: "Next status" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel" })
    ).not.toBeInTheDocument();
  });

  it("displays inline API error message and disables buttons while mutating", () => {
    render(
      <BookingCard
        booking={makeBooking({ status: "requested" })}
        onAssign={vi.fn()}
        onAdvance={vi.fn()}
        onCancel={vi.fn()}
        isMutating={true}
        errorMessage="No ambulance available"
      />
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No ambulance available"
    );
    expect(screen.getByRole("button", { name: "Assign" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });
});
