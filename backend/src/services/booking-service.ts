import { randomUUID } from "node:crypto";
import type {
  AmbulanceDto,
  BookingDetailDto,
  BookingDto,
  CreateBookingInput,
  ListBookingsQuery,
  PaginatedBookingsDto,
} from "../contracts/booking.js";
import { NotFoundError } from "../domain/errors.js";
import {
  assertCanMove,
  nextStatus,
  releasesAmbulance,
} from "../domain/status-machine.js";
import type {
  AmbulanceRecord,
  AmbulanceRepository,
  BookingDetailRecord,
  BookingRecord,
  BookingRepository,
  Clock,
  EventPublisher,
} from "../ports/index.js";

function toAmbulanceDto(amb: AmbulanceRecord | null): AmbulanceDto | null {
  if (!amb) return null;
  return {
    id: amb.id,
    vehicleNumber: amb.vehicleNumber,
    type: amb.type,
    status: amb.status,
    lat: amb.lat,
    lng: amb.lng,
  };
}

function toBookingDto(record: BookingRecord): BookingDto {
  return {
    id: record.id,
    patientName: record.patientName,
    phone: record.phone,
    hospital: record.hospital,
    pickupLat: record.pickupLat,
    pickupLng: record.pickupLng,
    priority: record.priority,
    status: record.status,
    ambulanceId: record.ambulanceId,
    ambulance: toAmbulanceDto(record.ambulance),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function toBookingDetailDto(record: BookingDetailRecord): BookingDetailDto {
  return {
    ...toBookingDto(record),
    history: record.history.map((e) => ({
      from: e.from,
      to: e.to,
      at: e.at.toISOString(),
    })),
  };
}

export class BookingService {
  constructor(
    private readonly bookingRepo: BookingRepository,
    private readonly ambulanceRepo: AmbulanceRepository,
    private readonly eventPublisher: EventPublisher,
    private readonly clock: Clock
  ) {}

  async createBooking(input: CreateBookingInput): Promise<BookingDto> {
    const created = await this.bookingRepo.create(input, this.clock.now());
    return toBookingDto(created);
  }

  async listBookings(query: ListBookingsQuery): Promise<PaginatedBookingsDto> {
    const { items, total } = await this.bookingRepo.findMany({
      status: query.status,
      priority: query.priority,
      page: query.page,
      pageSize: query.pageSize,
    });

    return {
      items: items.map(toBookingDto),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async getBooking(id: string): Promise<BookingDetailDto> {
    const booking = await this.bookingRepo.findByIdWithHistory(id);
    if (!booking) {
      throw new NotFoundError(`Booking ${id} not found`);
    }
    return toBookingDetailDto(booking);
  }

  async updateStatus(
    id: string,
    requestedStatus?: "cancelled"
  ): Promise<BookingDto> {
    const existing = await this.bookingRepo.findByIdWithHistory(id);
    if (!existing) {
      throw new NotFoundError(`Booking ${id} not found`);
    }

    const targetStatus =
      requestedStatus === "cancelled"
        ? "cancelled"
        : nextStatus(existing.status);

    assertCanMove(existing.status, targetStatus);

    const now = this.clock.now();
    const updated = await this.bookingRepo.updateStatus({
      id,
      from: existing.status,
      to: targetStatus,
      releaseAmbulance: releasesAmbulance(targetStatus),
      now,
    });

    if (targetStatus === "completed" && updated.ambulance) {
      try {
        await this.eventPublisher.publish({
          type: "booking.completed",
          eventId: randomUUID(),
          bookingId: updated.id,
          patientName: updated.patientName,
          phone: updated.phone,
          ambulanceVehicleNumber: updated.ambulance.vehicleNumber,
          occurredAt: now.toISOString(),
        });
      } catch (err) {
        // Publish failures must not roll back or fail an already-committed DB transition.
        console.error("Failed to publish booking.completed event:", err);
      }
    }

    return toBookingDto(updated);
  }

  async listAmbulances(): Promise<AmbulanceDto[]> {
    const ambulances = await this.ambulanceRepo.findAll();
    return ambulances.map((a) => ({
      id: a.id,
      vehicleNumber: a.vehicleNumber,
      type: a.type,
      status: a.status,
      lat: a.lat,
      lng: a.lng,
    }));
  }
}
