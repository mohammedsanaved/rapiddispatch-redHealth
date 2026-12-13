import { Router } from "express";
import type { ReportService } from "../services/report-service.js";

export function createReportsRouter(reportService: ReportService): Router {
  const router = Router();

  router.get("/daily-summary", async (_req, res) => {
    const summary = await reportService.getDailySummary();
    res.json(summary);
  });

  return router;
}
