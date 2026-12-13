/** Base class for pure domain rule violations (mapped to HTTP status codes in errorHandler). */
export class DomainError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

export class InvalidTransitionError extends DomainError {
  constructor(from: string, to?: string) {
    const message = to
      ? `Cannot move from ${from} to ${to}`
      : `No forward transition available from ${from}`;
    super("INVALID_TRANSITION", message);
  }
}

export class NoAmbulanceAvailableError extends DomainError {
  constructor(message = "No ambulance available") {
    super("NO_AMBULANCE_AVAILABLE", message);
  }
}

export class AlreadyAssignedError extends DomainError {
  constructor(message = "Booking is already assigned") {
    super("ALREADY_ASSIGNED", message);
  }
}

export class NotFoundError extends DomainError {
  constructor(message = "Resource not found") {
    super("NOT_FOUND", message);
  }
}
