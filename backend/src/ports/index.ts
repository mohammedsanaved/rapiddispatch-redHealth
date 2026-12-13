import type { AmbulanceType, Priority } from "../domain/ambulance-selector.js";
import type { BookingStatus } from "../domain/status-machine.js";

export interface Clock {
  now(): Date;
}

export interface DomainEventBase {
  eventId: string;
  bookingId: string;
  patientName: string;
  phone: string;
  ambulanceVehicleNumber: string;
  occurredAt: string;
}

export interface BookingAssignedEvent extends DomainEventBase {
  type: "booking.assigned";
  etaMinutes?: number;
}

export interface BookingCompletedEvent extends DomainEventBase {
  type: "booking.completed";
}

export type DomainEvent = BookingAssignedEvent | BookingCompletedEvent;

export interface EventPublisher {
  publish(event: DomainEvent): Promise<void>;
}

export interface AmbulanceRecord {
  id: string;
  vehicleNumber: string;
  type: AmbulanceType;
  status: "available" | "busy";
  lat: number;
  lng: number;
}

export interface BookingStatusEventRecord {
  from: BookingStatus | null;
  to: BookingStatus;
  at: Date;
}

export interface BookingRecord {
  id: string;
  patientName: string;
  phone: string;
  hospital: string;
  pickupLat: number;
  pickupLng: number;
  priority: Priority;
  status: BookingStatus;
  ambulanceId: string | null;
  ambulance: AmbulanceRecord | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingDetailRecord extends BookingRecord {
  history: BookingStatusEventRecord[];
}

export interface CreateBookingData {
  patientName: string;
  phone: string;
  hospital: string;
  pickupLat: number;
  pickupLng: number;
  priority: Priority;
}

export interface ListBookingsFilter {
  status?: BookingStatus;
  priority?: Priority;
  page: number;
  pageSize: number;
}

export interface UpdateBookingStatusParams {
  id: string;
  from: BookingStatus;
  to: BookingStatus;
  releaseAmbulance: boolean;
  now: Date;
}

export interface BookingRepository {
  create(data: CreateBookingData, now: Date): Promise<BookingRecord>;
  findMany(filter: ListBookingsFilter): Promise<{ items: BookingRecord[]; total: number }>;
  findByIdWithHistory(id: string): Promise<BookingDetailRecord | null>;
  updateStatus(params: UpdateBookingStatusParams): Promise<BookingRecord>;
}

export interface AmbulanceRepository {
  findAll(): Promise<AmbulanceRecord[]>;
}

export interface AssignmentRepository {
  assignAtomic(bookingId: string, now: Date): Promise<BookingRecord>;
}

export interface DailySummaryRecord {
  byStatus: Record<BookingStatus, number>;
  avgRequestedToAtPickupMinutes: number | null;
}

export interface ReportRepository {
  getDailySummary(dayStart: Date, dayEnd: Date): Promise<DailySummaryRecord>;
}
