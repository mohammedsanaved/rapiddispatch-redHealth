import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import App from "./App";

describe("App", () => {
  it("renders RapidDispatch dashboard shell", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ items: [], page: 1, pageSize: 100, total: 0 }),
      })
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    );

    expect(screen.getByText("RapidDispatch")).toBeInTheDocument();
    expect(screen.getByText("New Booking")).toBeInTheDocument();
    expect(screen.getByText("Fleet Status")).toBeInTheDocument();
  });
});
