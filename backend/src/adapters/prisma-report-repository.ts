import type { PrismaClient } from "@prisma/client";
import { ALL_STATUSES, type BookingStatus } from "../domain/status-machine.js";
import type { DailySummaryRecord, ReportRepository } from "../ports/index.js";

function emptyStatusCounts(): Record<BookingStatus, number> {
  return Object.fromEntries(ALL_STATUSES.map((s) => [s, 0])) as Record<
    BookingStatus,
    number
  >;
}

interface AvgRow {
  avgMinutes: number | null;
}

export class PrismaReportRepository implements ReportRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getDailySummary(
    dayStart: Date,
    dayEnd: Date
  ): Promise<DailySummaryRecord> {
    const [grouped, avgRows] = await Promise.all([
      this.prisma.booking.groupBy({
        by: ["status"],
        where: {
          createdAt: { gte: dayStart, lt: dayEnd },
        },
        _count: { _all: true },
      }),
      this.prisma.$queryRaw<AvgRow[]>`
        SELECT AVG(EXTRACT(EPOCH FROM (e_pickup."at" - e_req."at")) / 60.0)::double precision AS "avgMinutes"
        FROM "Booking" b
        JOIN "BookingStatusEvent" e_req
          ON e_req."bookingId" = b.id AND e_req."to" = 'requested'
        JOIN "BookingStatusEvent" e_pickup
          ON e_pickup."bookingId" = b.id AND e_pickup."to" = 'at_pickup'
        WHERE b."createdAt" >= ${dayStart} AND b."createdAt" < ${dayEnd}
      `,
    ]);

    const byStatus = emptyStatusCounts();
    for (const row of grouped) {
      byStatus[row.status] = row._count._all;
    }

    const rawAvg = avgRows[0]?.avgMinutes ?? null;
    const avgRequestedToAtPickupMinutes =
      rawAvg !== null ? Number(rawAvg.toFixed(2)) : null;

    return { byStatus, avgRequestedToAtPickupMinutes };
  }
}
