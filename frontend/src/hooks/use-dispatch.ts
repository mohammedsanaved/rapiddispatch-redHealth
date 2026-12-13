import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  advanceBookingStatus,
  assignBooking,
  cancelBooking,
  createBooking,
  listAmbulances,
  listBookings,
} from "../api/api-client";
import type { CreateBookingInput } from "../api/schemas";
import type { BookingStatus, PaginatedBookingsDto } from "../api/types";

const NEXT_STATUS: Partial<Record<BookingStatus, BookingStatus>> = {
  assigned: "en_route",
  en_route: "at_pickup",
  at_pickup: "to_hospital",
  to_hospital: "completed",
};

const CANCELLABLE_STATUSES = new Set<BookingStatus>([
  "requested",
  "assigned",
  "en_route",
  "at_pickup",
]);

export function useBookings() {
  return useQuery({
    queryKey: ["bookings"],
    queryFn: listBookings,
    staleTime: 2000,
    refetchInterval: 3000,
    refetchIntervalInBackground: false,
  });
}

export function useAmbulances() {
  return useQuery({
    queryKey: ["ambulances"],
    queryFn: listAmbulances,
    staleTime: 2000,
    refetchInterval: 3000,
    refetchIntervalInBackground: false,
  });
}

function useInvalidateDispatch() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["bookings"] }),
      queryClient.invalidateQueries({ queryKey: ["ambulances"] }),
    ]);
}

export function useCreateBooking() {
  const invalidate = useInvalidateDispatch();
  return useMutation({
    mutationFn: (input: CreateBookingInput) => createBooking(input),
    onSuccess: invalidate,
  });
}

export function useAssignBooking() {
  const invalidate = useInvalidateDispatch();
  return useMutation({
    mutationFn: (id: string) => assignBooking(id),
    onSuccess: invalidate,
  });
}

export function useAdvanceStatus() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateDispatch();

  return useMutation({
    mutationFn: (id: string) => advanceBookingStatus(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["bookings"] });
      const previous = queryClient.getQueryData<PaginatedBookingsDto>([
        "bookings",
      ]);

      queryClient.setQueryData<PaginatedBookingsDto>(["bookings"], (old) => {
        if (!old) return old;
        return {
          ...old,
          items: old.items.map((item) => {
            if (item.id !== id) return item;
            const next = NEXT_STATUS[item.status];
            return next ? { ...item, status: next } : item;
          }),
        };
      });

      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["bookings"], context.previous);
      }
    },
    onSettled: invalidate,
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateDispatch();

  return useMutation({
    mutationFn: (id: string) => cancelBooking(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["bookings"] });
      const previous = queryClient.getQueryData<PaginatedBookingsDto>([
        "bookings",
      ]);

      queryClient.setQueryData<PaginatedBookingsDto>(["bookings"], (old) => {
        if (!old) return old;
        return {
          ...old,
          items: old.items.map((item) =>
            item.id === id && CANCELLABLE_STATUSES.has(item.status)
              ? { ...item, status: "cancelled" }
              : item
          ),
        };
      });

      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["bookings"], context.previous);
      }
    },
    onSettled: invalidate,
  });
}
