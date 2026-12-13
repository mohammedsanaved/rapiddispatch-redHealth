import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { describe, expect, it } from "vitest";
import { CreateBookingForm } from "./CreateBookingForm";

function renderForm() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <CreateBookingForm />
    </QueryClientProvider>
  );
}

describe("CreateBookingForm inline validation", () => {
  it("shows inline error messages on blur/change without submitting", async () => {
    renderForm();

    const nameInput = screen.getByLabelText("Patient Name");
    fireEvent.focus(nameInput);
    fireEvent.blur(nameInput);

    const phoneInput = screen.getByLabelText("Phone");
    fireEvent.change(phoneInput, { target: { value: "abc" } });
    fireEvent.blur(phoneInput);

    const latInput = screen.getByLabelText("Pickup Lat");
    fireEvent.change(latInput, { target: { value: "120" } });
    fireEvent.blur(latInput);

    await waitFor(() => {
      expect(screen.getByText("Patient name is required")).toBeInTheDocument();
      expect(screen.getByText("Enter a valid phone number")).toBeInTheDocument();
      expect(screen.getByText("Latitude <= 90")).toBeInTheDocument();
    });
  });
});
