import { z } from "zod";
import { ALL_STATUSES } from "../domain/status-machine.js";

export const PrioritySchema = z.enum(["critical", "urgent", "normal"]);
export const BookingStatusSchema = z.enum(ALL_STATUSES);
export const AmbulanceTypeSchema = z.enum(["ALS", "BLS"]);
export const AmbulanceStatusSchema = z.enum(["available", "busy"]);

export const CreateBookingSchema = z.object({
  patientName: z.string().trim().min(1, "Patient name is required"),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s\-()]{7,20}$/, "Invalid phone number"),
  hospital: z.string().trim().min(1, "Hospital is required"),
  pickupLat: z.number().min(-90).max(90),
  pickupLng: z.number().min(-180).max(180),
  priority: PrioritySchema,
});

export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;

export const ListBookingsQuerySchema = z.object({
  status: BookingStatusSchema.optional(),
  priority: PrioritySchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListBookingsQuery = z.infer<typeof ListBookingsQuerySchema>;

export const BookingIdParamsSchema = z.object({
  id: z.string().trim().min(1, "Booking id is required"),
});

export const UpdateBookingStatusSchema = z
  .object({
    status: z.literal("cancelled").optional(),
  })
  .optional();

export interface AmbulanceDto {
  id: string;
  vehicleNumber: string;
  type: z.infer<typeof AmbulanceTypeSchema>;
  status: z.infer<typeof AmbulanceStatusSchema>;
  lat: number;
  lng: number;
}

export interface BookingStatusEventDto {
  from: z.infer<typeof BookingStatusSchema> | null;
  to: z.infer<typeof BookingStatusSchema>;
  at: string;
}

export interface BookingDto {
  id: string;
  patientName: string;
  phone: string;
  hospital: string;
  pickupLat: number;
  pickupLng: number;
  priority: z.infer<typeof PrioritySchema>;
  status: z.infer<typeof BookingStatusSchema>;
  ambulanceId: string | null;
  ambulance: AmbulanceDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssignBookingResponseDto extends BookingDto {
  etaMinutes?: number;
}

export interface DailySummaryDto {
  date: string;
  totalBookings: number;
  byStatus: Record<z.infer<typeof BookingStatusSchema>, number>;
  avgRequestedToAtPickupMinutes: number | null;
}

export interface BookingDetailDto extends BookingDto {
  history: BookingStatusEventDto[];
}

export interface PaginatedBookingsDto {
  items: BookingDto[];
  page: number;
  pageSize: number;
  total: number;
}
