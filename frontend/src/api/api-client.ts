import type { CreateBookingInput } from "./schemas";
import type { AmbulanceDto, BookingDto, PaginatedBookingsDto } from "./types";

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let code = "HTTP_ERROR";
    let message = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as {
        code?: string;
        message?: string;
      };
      if (errBody.code) code = errBody.code;
      if (errBody.message) message = errBody.message;
    } catch {
      // Fallback to generic HTTP message when response is not JSON.
    }
    throw new ApiError(res.status, code, message);
  }

  const contentType = res.headers?.get("content-type") ?? "";
  if (contentType && !contentType.includes("application/json")) {
    throw new ApiError(
      res.status,
      "INVALID_RESPONSE",
      "Dispatch API returned non-JSON response (check VITE_API_URL or ensure backend is running)"
    );
  }

  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError(
      res.status,
      "INVALID_RESPONSE",
      "Dispatch API returned invalid JSON (check VITE_API_URL or ensure backend is running)"
    );
  }
}

export function listBookings(): Promise<PaginatedBookingsDto> {
  return requestJson<PaginatedBookingsDto>("/bookings?page=1&pageSize=100");
}

export function createBooking(input: CreateBookingInput): Promise<BookingDto> {
  return requestJson<BookingDto>("/bookings", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function assignBooking(id: string): Promise<BookingDto> {
  return requestJson<BookingDto>(`/bookings/${id}/assign`, {
    method: "POST",
  });
}

export function advanceBookingStatus(id: string): Promise<BookingDto> {
  return requestJson<BookingDto>(`/bookings/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({}),
  });
}

export function cancelBooking(id: string): Promise<BookingDto> {
  return requestJson<BookingDto>(`/bookings/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status: "cancelled" }),
  });
}

export function listAmbulances(): Promise<AmbulanceDto[]> {
  return requestJson<AmbulanceDto[]>("/ambulances");
}
