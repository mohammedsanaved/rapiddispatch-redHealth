import type { z } from "zod";
import type {
  AmbulanceStatusSchema,
  AmbulanceTypeSchema,
  BookingStatusSchema,
  PrioritySchema,
} from "./schemas";

export type Priority = z.infer<typeof PrioritySchema>;
export type BookingStatus = z.infer<typeof BookingStatusSchema>;
export type AmbulanceType = z.infer<typeof AmbulanceTypeSchema>;
export type AmbulanceStatus = z.infer<typeof AmbulanceStatusSchema>;

export interface AmbulanceDto {
  id: string;
  vehicleNumber: string;
  type: AmbulanceType;
  status: AmbulanceStatus;
  lat: number;
  lng: number;
}

export interface BookingDto {
  id: string;
  patientName: string;
  phone: string;
  hospital: string;
  pickupLat: number;
  pickupLng: number;
  priority: Priority;
  status: BookingStatus;
  ambulanceId: string | null;
  ambulance: AmbulanceDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedBookingsDto {
  items: BookingDto[];
  page: number;
  pageSize: number;
  total: number;
}
