import type { PrismaClient } from "@prisma/client";
import { InvalidTransitionError, NotFoundError } from "../domain/errors.js";
import type {
  AmbulanceRecord,
  BookingDetailRecord,
  BookingRecord,
  BookingRepository,
  CreateBookingData,
  ListBookingsFilter,
  UpdateBookingStatusParams,
} from "../ports/index.js";

function toAmbulanceRecord(
  amb: {
    id: string;
    vehicleNumber: string;
    type: "ALS" | "BLS";
    status: "available" | "busy";
    lat: number;
    lng: number;
  } | null
): AmbulanceRecord | null {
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

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateBookingData, now: Date): Promise<BookingRecord> {
    const created = await this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.create({
        data: {
          patientName: data.patientName,
          phone: data.phone,
          hospital: data.hospital,
          pickupLat: data.pickupLat,
          pickupLng: data.pickupLng,
          priority: data.priority,
          status: "requested",
          createdAt: now,
          updatedAt: now,
        },
        include: { ambulance: true },
      });

      await tx.bookingStatusEvent.create({
        data: {
          bookingId: booking.id,
          from: null,
          to: "requested",
          at: now,
        },
      });

      return booking;
    });

    return {
      ...created,
      ambulance: toAmbulanceRecord(created.ambulance),
    };
  }

  async findMany(
    filter: ListBookingsFilter
  ): Promise<{ items: BookingRecord[]; total: number }> {
    const where = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.priority ? { priority: filter.priority } : {}),
    };

    const skip = (filter.page - 1) * filter.pageSize;

    const rows = await this.prisma.booking.findMany({
      where,
      include: { ambulance: true },
      // Priority enum is declared (critical, urgent, normal), so ascending enum order sorts critical -> urgent -> normal.
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
      skip,
      take: filter.pageSize,
    });

    // Skip COUNT(*) when page 1 already contains all matching rows.
    const total =
      filter.page === 1 && rows.length < filter.pageSize
        ? rows.length
        : await this.prisma.booking.count({ where });

    return {
      items: rows.map((row) => ({
        ...row,
        ambulance: toAmbulanceRecord(row.ambulance),
      })),
      total,
    };
  }

  async findByIdWithHistory(id: string): Promise<BookingDetailRecord | null> {
    const row = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        ambulance: true,
        events: { orderBy: { at: "asc" } },
      },
    });

    if (!row) return null;

    return {
      id: row.id,
      patientName: row.patientName,
      phone: row.phone,
      hospital: row.hospital,
      pickupLat: row.pickupLat,
      pickupLng: row.pickupLng,
      priority: row.priority,
      status: row.status,
      ambulanceId: row.ambulanceId,
      ambulance: toAmbulanceRecord(row.ambulance),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      history: row.events.map((e) => ({
        from: e.from,
        to: e.to,
        at: e.at,
      })),
    };
  }

  async updateStatus(params: UpdateBookingStatusParams): Promise<BookingRecord> {
    const updated = await this.prisma.$transaction(async (tx) => {
      // Compare-and-set on expected `from` status to prevent concurrent double-advances.
      const res = await tx.booking.updateMany({
        where: { id: params.id, status: params.from },
        data: {
          status: params.to,
          updatedAt: params.now,
        },
      });

      if (res.count === 0) {
        const current = await tx.booking.findUnique({
          where: { id: params.id },
          select: { status: true },
        });
        if (!current) {
          throw new NotFoundError(`Booking ${params.id} not found`);
        }
        throw new InvalidTransitionError(current.status, params.to);
      }

      const booking = await tx.booking.findUniqueOrThrow({
        where: { id: params.id },
        include: { ambulance: true },
      });

      await tx.bookingStatusEvent.create({
        data: {
          bookingId: params.id,
          from: params.from,
          to: params.to,
          at: params.now,
        },
      });

      // Release assigned ambulance back to available in the same transaction.
      if (params.releaseAmbulance && booking.ambulanceId) {
        const released = await tx.ambulance.update({
          where: { id: booking.ambulanceId },
          data: { status: "available", updatedAt: params.now },
        });
        return { ...booking, ambulance: released };
      }

      return booking;
    });

    return {
      ...updated,
      ambulance: toAmbulanceRecord(updated.ambulance),
    };
  }
}
