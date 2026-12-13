import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import {
  AlreadyAssignedError,
  InvalidTransitionError,
  NoAmbulanceAvailableError,
  NotFoundError,
} from "../domain/errors.js";

/**
 * Central 4-argument Express 5 error handler.
 * Express 5 forwards rejected async route promises here automatically.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: "Request validation failed",
      details: err.issues,
    });
    return;
  }

  if (err instanceof NotFoundError) {
    res.status(404).json({
      code: err.code,
      message: err.message,
    });
    return;
  }

  if (
    err instanceof InvalidTransitionError ||
    err instanceof NoAmbulanceAvailableError ||
    err instanceof AlreadyAssignedError
  ) {
    res.status(409).json({
      code: err.code,
      message: err.message,
    });
    return;
  }

  console.error(err);
  res.status(500).json({
    code: "INTERNAL_ERROR",
    message: "Internal server error",
  });
}
