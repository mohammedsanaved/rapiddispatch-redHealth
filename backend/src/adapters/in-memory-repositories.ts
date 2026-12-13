import { randomUUID } from "node:crypto";
import { selectAmbulance, type Priority } from "../domain/ambulance-selector.js";
import {
  AlreadyAssignedError,
  InvalidTransitionError,
  NoAmbulanceAvailableError,
  NotFoundError,
} from "../domain/errors.js";
import {
  ALL_STATUSES,
  assertCanMove,
  type BookingStatus,
} from "../domain/status-machine.js";
import type {
  AmbulanceRecord,
  AmbulanceRepository,
  AssignmentRepository,
  BookingDetailRecord,
  BookingRecord,
  BookingRepository,
  BookingStatusEventRecord,
  CreateBookingData,
  DailySummaryRecord,
  ListBookingsFilter,
  ReportRepository,
  UpdateBookingStatusParams,
} from "../ports/index.js";

const PRIORITY_RANK: Record<Priority, number> = {
  critical: 0,
  urgent: 1,
  normal: 2,
};

export class InMemoryAmbulanceRepository implements AmbulanceRepository {
  readonly items: AmbulanceRecord[] = [];

  constructor(initial: AmbulanceRecord[] = []) {
    this.items = initial.map((a) => ({ ...a }));
  }

  async findAll(): Promise<AmbulanceRecord[]> {
    return [...this.items].sort((a, b) =>
      a.vehicleNumber.localeCompare(b.vehicleNumber)
    );
  }
}

export class InMemoryBookingRepository implements BookingRepository {
  readonly bookings = new Map<string, BookingRecord>();
  readonly history = new Map<string, BookingStatusEventRecord[]>();

  constructor(private readonly ambulanceRepo: InMemoryAmbulanceRepository) {}

  async create(data: CreateBookingData, now: Date): Promise<BookingRecord> {
    const id = randomUUID();
    const record: BookingRecord = {
      id,
      patientName: data.patientName,
      phone: data.phone,
      hospital: data.hospital,
      pickupLat: data.pickupLat,
      pickupLng: data.pickupLng,
      priority: data.priority,
      status: "requested",
      ambulanceId: null,
      ambulance: null,
      createdAt: now,
      updatedAt: now,
    };
    this.bookings.set(id, record);
    this.history.set(id, [{ from: null, to: "requested", at: now }]);
    return { ...record };
  }

  /** Helper for tests that need a booking already assigned to an ambulance. */
  seedBooking(
    record: BookingRecord,
    events: BookingStatusEventRecord[] = []
  ): void {
    this.bookings.set(record.id, { ...record });
    this.history.set(record.id, [...events]);
  }

  async findMany(
    filter: ListBookingsFilter
  ): Promise<{ items: BookingRecord[]; total: number }> {
    const filtered = [...this.bookings.values()].filter((b) => {
      if (filter.status && b.status !== filter.status) return false;
      if (filter.priority && b.priority !== filter.priority) return false;
      return true;
    });

    filtered.sort((a, b) => {
      const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (rankDiff !== 0) return rankDiff;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });

    const start = (filter.page - 1) * filter.pageSize;
    const items = filtered.slice(start, start + filter.pageSize);
    return { items: items.map((b) => ({ ...b })), total: filtered.length };
  }

  async findByIdWithHistory(id: string): Promise<BookingDetailRecord | null> {
    const booking = this.bookings.get(id);
    if (!booking) return null;
    const events = this.history.get(id) ?? [];
    return {
      ...booking,
      history: [...events],
    };
  }

  async updateStatus(params: UpdateBookingStatusParams): Promise<BookingRecord> {
    const booking = this.bookings.get(params.id);
    if (!booking) {
      throw new NotFoundError(`Missing booking ${params.id}`);
    }
    if (booking.status !== params.from) {
      throw new InvalidTransitionError(booking.status, params.to);
    }

    booking.status = params.to;
    booking.updatedAt = params.now;

    const events = this.history.get(params.id) ?? [];
    events.push({ from: params.from as BookingStatus, to: params.to, at: params.now });
    this.history.set(params.id, events);

    if (params.releaseAmbulance && booking.ambulanceId) {
      const amb = this.ambulanceRepo.items.find(
        (a) => a.id === booking.ambulanceId
      );
      if (amb) {
        amb.status = "available";
        booking.ambulance = { ...amb };
      }
    }

    return { ...booking };
  }
}

export class InMemoryAssignmentRepository implements AssignmentRepository {
  constructor(
    private readonly bookingRepo: InMemoryBookingRepository,
    private readonly ambulanceRepo: InMemoryAmbulanceRepository
  ) {}

  async assignAtomic(bookingId: string, now: Date): Promise<BookingRecord> {
    const booking = this.bookingRepo.bookings.get(bookingId);
    if (!booking) {
      throw new NotFoundError(`Booking ${bookingId} not found`);
    }
    if (
      booking.status === "assigned" ||
      booking.status === "en_route" ||
      booking.status === "at_pickup" ||
      booking.status === "to_hospital"
    ) {
      throw new AlreadyAssignedError(`Booking ${bookingId} is already assigned`);
    }
    assertCanMove(booking.status, "assigned");

    const available = this.ambulanceRepo.items.filter(
      (a) => a.status === "available"
    );
    const chosen = selectAmbulance(
      {
        priority: booking.priority,
        pickupLat: booking.pickupLat,
        pickupLng: booking.pickupLng,
      },
      available
    );
    if (!chosen) {
      throw new NoAmbulanceAvailableError();
    }

    chosen.status = "busy";
    const from = booking.status;
    booking.status = "assigned";
    booking.ambulanceId = chosen.id;
    booking.ambulance = { ...chosen };
    booking.updatedAt = now;

    const events = this.bookingRepo.history.get(bookingId) ?? [];
    events.push({ from, to: "assigned", at: now });
    this.bookingRepo.history.set(bookingId, events);

    return { ...booking };
  }
}

export class InMemoryReportRepository implements ReportRepository {
  constructor(private readonly bookingRepo: InMemoryBookingRepository) {}

  async getDailySummary(
    dayStart: Date,
    dayEnd: Date
  ): Promise<DailySummaryRecord> {
    const byStatus = Object.fromEntries(
      ALL_STATUSES.map((s) => [s, 0])
    ) as Record<BookingStatus, number>;

    const durationsMinutes: number[] = [];

    for (const booking of this.bookingRepo.bookings.values()) {
      if (booking.createdAt < dayStart || booking.createdAt >= dayEnd) {
        continue;
      }
      byStatus[booking.status] += 1;

      const events = this.bookingRepo.history.get(booking.id) ?? [];
      const requestedAt = events.find((e) => e.to === "requested")?.at;
      const atPickupAt = events.find((e) => e.to === "at_pickup")?.at;
      if (requestedAt && atPickupAt) {
        durationsMinutes.push(
          (atPickupAt.getTime() - requestedAt.getTime()) / 60_000
        );
      }
    }

    const avgRequestedToAtPickupMinutes =
      durationsMinutes.length > 0
        ? Number(
            (
              durationsMinutes.reduce((sum, v) => sum + v, 0) /
              durationsMinutes.length
            ).toFixed(2)
          )
        : null;

    return { byStatus, avgRequestedToAtPickupMinutes };
  }
}
