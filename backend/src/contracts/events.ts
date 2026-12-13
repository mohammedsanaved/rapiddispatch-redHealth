import { z } from "zod";

const DomainEventBaseSchema = z.object({
  eventId: z.string().min(1),
  bookingId: z.string().min(1),
  patientName: z.string().min(1),
  phone: z.string().min(1),
  ambulanceVehicleNumber: z.string().min(1),
  occurredAt: z.string().min(1),
});

export const BookingAssignedEventSchema = DomainEventBaseSchema.extend({
  type: z.literal("booking.assigned"),
  etaMinutes: z.number().positive().optional(),
});

export const BookingCompletedEventSchema = DomainEventBaseSchema.extend({
  type: z.literal("booking.completed"),
});

export const DomainEventSchema = z.discriminatedUnion("type", [
  BookingAssignedEventSchema,
  BookingCompletedEventSchema,
]);
