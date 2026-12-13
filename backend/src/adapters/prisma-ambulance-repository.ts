import type { PrismaClient } from "@prisma/client";
import type { AmbulanceRecord, AmbulanceRepository } from "../ports/index.js";

export class PrismaAmbulanceRepository implements AmbulanceRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(): Promise<AmbulanceRecord[]> {
    const rows = await this.prisma.ambulance.findMany({
      orderBy: { vehicleNumber: "asc" },
    });

    return rows.map((row) => ({
      id: row.id,
      vehicleNumber: row.vehicleNumber,
      type: row.type,
      status: row.status,
      lat: row.lat,
      lng: row.lng,
    }));
  }
}
