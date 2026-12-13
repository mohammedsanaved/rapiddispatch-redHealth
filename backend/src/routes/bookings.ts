import { Router } from "express";
import {
  BookingIdParamsSchema,
  CreateBookingSchema,
  ListBookingsQuerySchema,
  UpdateBookingStatusSchema,
  type CreateBookingInput,
  type ListBookingsQuery,
} from "../contracts/booking.js";
import { getValidated, validate } from "../middleware/validate.js";
import type { AssignmentService } from "../services/assignment-service.js";
import type { BookingService } from "../services/booking-service.js";

export function createBookingsRouter(
  bookingService: BookingService,
  assignmentService: AssignmentService
): Router {
  const router = Router();

  router.post(
    "/",
    validate({ body: CreateBookingSchema }),
    async (_req, res) => {
      const { body } = getValidated<CreateBookingInput>(res);
      const created = await bookingService.createBooking(body);
      res.status(201).json(created);
    }
  );

  router.get(
    "/",
    validate({ query: ListBookingsQuerySchema }),
    async (_req, res) => {
      const { query } = getValidated<unknown, ListBookingsQuery>(res);
      const result = await bookingService.listBookings(query);
      res.json(result);
    }
  );

  router.get(
    "/:id",
    validate({ params: BookingIdParamsSchema }),
    async (_req, res) => {
      const { params } = getValidated<unknown, unknown, { id: string }>(res);
      const booking = await bookingService.getBooking(params.id);
      res.json(booking);
    }
  );

  router.patch(
    "/:id/status",
    validate({
      params: BookingIdParamsSchema,
      body: UpdateBookingStatusSchema,
    }),
    async (_req, res) => {
      const { params, body } = getValidated<
        { status?: "cancelled" } | undefined,
        unknown,
        { id: string }
      >(res);
      const updated = await bookingService.updateStatus(
        params.id,
        body?.status
      );
      res.json(updated);
    }
  );

  router.post(
    "/:id/assign",
    validate({ params: BookingIdParamsSchema }),
    async (_req, res) => {
      const { params } = getValidated<unknown, unknown, { id: string }>(res);
      const assigned = await assignmentService.assign(params.id);
      res.json(assigned);
    }
  );

  return router;
}
