import { z } from "zod";

export const PrioritySchema = z.enum(["critical", "urgent", "normal"]);

export const BookingStatusSchema = z.enum([
  "requested",
  "assigned",
  "en_route",
  "at_pickup",
  "to_hospital",
  "completed",
  "cancelled",
]);

export const AmbulanceTypeSchema = z.enum(["ALS", "BLS"]);
export const AmbulanceStatusSchema = z.enum(["available", "busy"]);

const requiredCoord = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => {
      if (val === "" || val === null || val === undefined) return Number.NaN;
      return typeof val === "number" ? val : Number(val);
    },
    z
      .number({ message: `${label} is required` })
      .refine((n) => !Number.isNaN(n), `${label} is required`)
      .min(min, `${label} >= ${min}`)
      .max(max, `${label} <= ${max}`)
  );

export const CreateBookingSchema = z.object({
  patientName: z.string().trim().min(1, "Patient name is required"),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s\-()]{7,20}$/, "Enter a valid phone number"),
  hospital: z.string().trim().min(1, "Hospital is required"),
  pickupLat: requiredCoord(-90, 90, "Latitude"),
  pickupLng: requiredCoord(-180, 180, "Longitude"),
  priority: PrioritySchema,
});

export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;
