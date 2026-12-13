import { randomUUID } from "node:crypto";
import type { AssignBookingResponseDto } from "../contracts/booking.js";
import { estimateEtaMinutes, haversineKm } from "../domain/geo.js";
import type {
  AssignmentRepository,
  BookingRecord,
  Clock,
  EventPublisher,
} from "../ports/index.js";

function toAssignResponseDto(
  record: BookingRecord,
  etaMinutes?: number
): AssignBookingResponseDto {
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
    ambulance: record.ambulance
      ? {
          id: record.ambulance.id,
          vehicleNumber: record.ambulance.vehicleNumber,
          type: record.ambulance.type,
          status: record.ambulance.status,
          lat: record.ambulance.lat,
          lng: record.ambulance.lng,
        }
      : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    ...(etaMinutes !== undefined ? { etaMinutes } : {}),
  };
}

export class AssignmentService {
  constructor(
    private readonly assignmentRepo: AssignmentRepository,
    private readonly eventPublisher: EventPublisher,
    private readonly clock: Clock
  ) {}

  async assign(bookingId: string): Promise<AssignBookingResponseDto> {
    const now = this.clock.now();
    const assigned = await this.assignmentRepo.assignAtomic(bookingId, now);

    let etaMinutes: number | undefined;
    if (assigned.ambulance) {
      const distanceKm = haversineKm(
        { lat: assigned.pickupLat, lng: assigned.pickupLng },
        { lat: assigned.ambulance.lat, lng: assigned.ambulance.lng }
      );
      etaMinutes = estimateEtaMinutes(distanceKm);

      // Publish only after the DB transaction has committed.
      try {
        await this.eventPublisher.publish({
          type: "booking.assigned",
          eventId: randomUUID(),
          bookingId: assigned.id,
          patientName: assigned.patientName,
          phone: assigned.phone,
          ambulanceVehicleNumber: assigned.ambulance.vehicleNumber,
          occurredAt: now.toISOString(),
          etaMinutes,
        });
      } catch (err) {
        console.error("Failed to publish booking.assigned event:", err);
      }
    }

    return toAssignResponseDto(assigned, etaMinutes);
  }
}
