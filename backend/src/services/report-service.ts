import type { DailySummaryDto } from "../contracts/booking.js";
import type { Clock, ReportRepository } from "../ports/index.js";

export class ReportService {
  constructor(
    private readonly reportRepo: ReportRepository,
    private readonly clock: Clock
  ) {}

  async getDailySummary(): Promise<DailySummaryDto> {
    const now = this.clock.now();
    const dayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    const { byStatus, avgRequestedToAtPickupMinutes } =
      await this.reportRepo.getDailySummary(dayStart, dayEnd);

    const totalBookings = Object.values(byStatus).reduce((a, b) => a + b, 0);

    return {
      date: dayStart.toISOString().slice(0, 10),
      totalBookings,
      byStatus,
      avgRequestedToAtPickupMinutes,
    };
  }
}
