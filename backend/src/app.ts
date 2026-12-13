import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import type { AppContainer } from "./container.js";
import { errorHandler } from "./middleware/error-handler.js";
import { createAmbulancesRouter } from "./routes/ambulances.js";
import { createBookingsRouter } from "./routes/bookings.js";
import { createReportsRouter } from "./routes/reports.js";

export function createApp(container: AppContainer): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
    })
  );
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok" });
  });

  app.use(
    "/bookings",
    createBookingsRouter(container.bookingService, container.assignmentService)
  );
  app.use("/ambulances", createAmbulancesRouter(container.bookingService));
  app.use("/reports", createReportsRouter(container.reportService));

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ code: "NOT_FOUND", message: "Route not found" });
  });

  app.use(errorHandler);

  return app;
}
