import type { PrismaClient } from "@prisma/client";
import { rankAmbulances, type AmbulanceType, type Priority } from "../domain/ambulance-selector.js";
import {
  AlreadyAssignedError,
  NoAmbulanceAvailableError,
  NotFoundError,
} from "../domain/errors.js";
import { assertCanMove, type BookingStatus } from "../domain/status-machine.js";
import type {
  AmbulanceRecord,
  AssignmentRepository,
  BookingRecord,
} from "../ports/index.js";

interface LockedBookingRow {
  id: string;
  patientName: string;
  phone: string;
  hospital: string;
  pickupLat: number;
  pickupLng: number;
  priority: Priority;
  status: BookingStatus;
  ambulanceId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface LockedAmbulanceRow {
  id: string;
  vehicleNumber: string;
  type: AmbulanceType;
  status: "available" | "busy";
  lat: number;
  lng: number;
}

export class PrismaAssignmentRepository implements AssignmentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async assignAtomic(bookingId: string, now: Date): Promise<BookingRecord> {
    return this.prisma.$transaction(async (tx) => {
      // 1. Lock the target booking row so concurrent assigns on the same booking serialize here.
      const bookings = await tx.$queryRaw<LockedBookingRow[]>`
        SELECT id, "patientName", phone, hospital, "pickupLat", "pickupLng", priority, status, "ambulanceId", "createdAt", "updatedAt"
        FROM "Booking"
        WHERE id = ${bookingId}
        FOR UPDATE
      `;

      const booking = bookings[0];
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

      // 2. Read available candidates without locking the whole table, then rank via pure domain logic.
      const available = await tx.$queryRaw<LockedAmbulanceRow[]>`
        SELECT id, "vehicleNumber", type, status, lat, lng
        FROM "Ambulance"
        WHERE status = 'available'
      `;

      const ranked = rankAmbulances(
        {
          priority: booking.priority,
          pickupLat: booking.pickupLat,
          pickupLng: booking.pickupLng,
        },
        available
      );

      // 3. Try to lock one candidate at a time with FOR UPDATE SKIP LOCKED so a concurrent
      //    dispatcher skips locked units and claims the next-nearest available ambulance.
      let chosen: LockedAmbulanceRow | null = null;
      for (const candidate of ranked) {
        const locked = await tx.$queryRaw<LockedAmbulanceRow[]>`
          SELECT id, "vehicleNumber", type, status, lat, lng
          FROM "Ambulance"
          WHERE id = ${candidate.id} AND status = 'available'
          FOR UPDATE SKIP LOCKED
        `;
        if (locked[0]) {
          chosen = locked[0];
          break;
        }
      }

      if (!chosen) {
        throw new NoAmbulanceAvailableError();
      }

      // 4. Persist ambulance -> busy, booking -> assigned, and status history in the same transaction.
      const updatedAmbulance = await tx.ambulance.update({
        where: { id: chosen.id },
        data: { status: "busy", updatedAt: now },
      });

      const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: "assigned",
          ambulanceId: chosen.id,
          updatedAt: now,
        },
      });

      await tx.bookingStatusEvent.create({
        data: {
          bookingId,
          from: booking.status,
          to: "assigned",
          at: now,
        },
      });

      const ambulanceRecord: AmbulanceRecord = {
        id: updatedAmbulance.id,
        vehicleNumber: updatedAmbulance.vehicleNumber,
        type: updatedAmbulance.type,
        status: updatedAmbulance.status,
        lat: updatedAmbulance.lat,
        lng: updatedAmbulance.lng,
      };

      return {
        ...updatedBooking,
        ambulance: ambulanceRecord,
      };
    });
  }
}
