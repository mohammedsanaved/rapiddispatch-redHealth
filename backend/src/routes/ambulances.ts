import { Router } from "express";
import type { BookingService } from "../services/booking-service.js";

export function createAmbulancesRouter(bookingService: BookingService): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    const ambulances = await bookingService.listAmbulances();
    res.json(ambulances);
  });

  return router;
}
