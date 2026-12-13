import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryEventPublisher } from "../adapters/in-memory-event-publisher.js";
import {
  InMemoryAmbulanceRepository,
  InMemoryAssignmentRepository,
  InMemoryBookingRepository,
  InMemoryReportRepository,
} from "../adapters/in-memory-repositories.js";
import { createApp } from "../app.js";
import type { AppContainer } from "../container.js";
import type { Clock } from "../ports/index.js";
import { AssignmentService } from "../services/assignment-service.js";
import { BookingService } from "../services/booking-service.js";
import { ReportService } from "../services/report-service.js";

class FakeClock implements Clock {
  private current = new Date("2026-12-12T10:00:00.000Z");

  now(): Date {
    const d = new Date(this.current.getTime());
    this.current = new Date(this.current.getTime() + 1000);
    return d;
  }
}

describe("REST API routes", () => {
  let ambulanceRepo: InMemoryAmbulanceRepository;
  let bookingRepo: InMemoryBookingRepository;
  let eventPublisher: InMemoryEventPublisher;
  let clock: FakeClock;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    ambulanceRepo = new InMemoryAmbulanceRepository([
      {
        id: "amb-1",
        vehicleNumber: "TS09-AMB-001",
        type: "ALS",
        status: "available",
        lat: 17.4399,
        lng: 78.4983,
      },
      {
        id: "amb-2",
        vehicleNumber: "TS09-AMB-002",
        type: "BLS",
        status: "busy",
        lat: 17.4435,
        lng: 78.3772,
      },
    ]);
    bookingRepo = new InMemoryBookingRepository(ambulanceRepo);
    eventPublisher = new InMemoryEventPublisher();
    clock = new FakeClock();
    const bookingService = new BookingService(
      bookingRepo,
      ambulanceRepo,
      eventPublisher,
      clock
    );
    const assignmentService = new AssignmentService(
      new InMemoryAssignmentRepository(bookingRepo, ambulanceRepo),
      eventPublisher,
      clock
    );
    const reportService = new ReportService(
      new InMemoryReportRepository(bookingRepo),
      clock
    );
    const container: AppContainer = {
      bookingService,
      assignmentService,
      reportService,
      eventPublisher,
      clock,
    };
    app = createApp(container);
  });

  it("POST /bookings creates a booking and GET /bookings/:id returns history", async () => {
    const createRes = await request(app).post("/bookings").send({
      patientName: "Aarav Sharma",
      phone: "+919876543210",
      hospital: "Apollo Jubilee Hills",
      pickupLat: 17.4325,
      pickupLng: 78.407,
      priority: "critical",
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("requested");
    expect(createRes.body.patientName).toBe("Aarav Sharma");

    const detailRes = await request(app).get(`/bookings/${createRes.body.id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.history).toHaveLength(1);
    expect(detailRes.body.history[0].to).toBe("requested");
  });

  it("POST /bookings returns 400 with VALIDATION_ERROR on invalid payload", async () => {
    const res = await request(app).post("/bookings").send({
      patientName: "",
      phone: "abc",
      hospital: "KIMS",
      pickupLat: 120,
      pickupLng: 78.4,
      priority: "critical",
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_ERROR");
    expect(Array.isArray(res.body.details)).toBe(true);
  });

  it("GET /bookings sorts critical -> urgent -> normal then createdAt and paginates", async () => {
    await request(app).post("/bookings").send({
      patientName: "Normal Patient",
      phone: "+919000000001",
      hospital: "KIMS",
      pickupLat: 17.44,
      pickupLng: 78.48,
      priority: "normal",
    });
    await request(app).post("/bookings").send({
      patientName: "Critical Patient",
      phone: "+919000000002",
      hospital: "KIMS",
      pickupLat: 17.44,
      pickupLng: 78.48,
      priority: "critical",
    });
    await request(app).post("/bookings").send({
      patientName: "Urgent Patient",
      phone: "+919000000003",
      hospital: "KIMS",
      pickupLat: 17.44,
      pickupLng: 78.48,
      priority: "urgent",
    });

    const listRes = await request(app).get("/bookings?page=1&pageSize=2");
    expect(listRes.status).toBe(200);
    expect(listRes.body.total).toBe(3);
    expect(listRes.body.page).toBe(1);
    expect(listRes.body.pageSize).toBe(2);
    expect(listRes.body.items.map((b: { priority: string }) => b.priority)).toEqual([
      "critical",
      "urgent",
    ]);

    const filteredRes = await request(app).get("/bookings?priority=normal");
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.total).toBe(1);
    expect(filteredRes.body.items[0].patientName).toBe("Normal Patient");
  });

  it("GET /bookings/:id returns 404 when booking does not exist", async () => {
    const res = await request(app).get("/bookings/non-existent-id");
    expect(res.status).toBe(404);
    expect(res.body.code).toBe("NOT_FOUND");
  });

  it("PATCH /bookings/:id/status advances through lifecycle, releases ambulance, and publishes booking.completed", async () => {
    const amb = ambulanceRepo.items[1]!; // busy BLS
    bookingRepo.seedBooking(
      {
        id: "b-1",
        patientName: "Priya",
        phone: "+919111111111",
        hospital: "Yashoda",
        pickupLat: 17.44,
        pickupLng: 78.48,
        priority: "urgent",
        status: "assigned",
        ambulanceId: amb.id,
        ambulance: { ...amb },
        createdAt: new Date("2026-12-12T10:00:00.000Z"),
        updatedAt: new Date("2026-12-12T10:00:00.000Z"),
      },
      [
        { from: null, to: "requested", at: new Date("2026-12-12T10:00:00.000Z") },
        { from: "requested", to: "assigned", at: new Date("2026-12-12T10:01:00.000Z") },
      ]
    );

    const step1 = await request(app).patch("/bookings/b-1/status").send({});
    expect(step1.status).toBe(200);
    expect(step1.body.status).toBe("en_route");

    const step2 = await request(app).patch("/bookings/b-1/status");
    expect(step2.status).toBe(200);
    expect(step2.body.status).toBe("at_pickup");

    const step3 = await request(app).patch("/bookings/b-1/status");
    expect(step3.status).toBe(200);
    expect(step3.body.status).toBe("to_hospital");

    // Cancelling at to_hospital must return 409
    const invalidCancel = await request(app)
      .patch("/bookings/b-1/status")
      .send({ status: "cancelled" });
    expect(invalidCancel.status).toBe(409);
    expect(invalidCancel.body.code).toBe("INVALID_TRANSITION");

    // Completing releases the ambulance and emits booking.completed
    const complete = await request(app).patch("/bookings/b-1/status");
    expect(complete.status).toBe(200);
    expect(complete.body.status).toBe("completed");
    expect(ambulanceRepo.items[1]!.status).toBe("available");
    expect(eventPublisher.events).toHaveLength(1);
    expect(eventPublisher.events[0]!.type).toBe("booking.completed");
  });

  it("PATCH /bookings/:id/status cancels from requested and returns 409 on subsequent advance", async () => {
    const created = await request(app).post("/bookings").send({
      patientName: "Rohan",
      phone: "+919222222222",
      hospital: "Care",
      pickupLat: 17.44,
      pickupLng: 78.48,
      priority: "normal",
    });

    const cancelled = await request(app)
      .patch(`/bookings/${created.body.id}/status`)
      .send({ status: "cancelled" });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe("cancelled");

    const afterTerminal = await request(app).patch(
      `/bookings/${created.body.id}/status`
    );
    expect(afterTerminal.status).toBe(409);
    expect(afterTerminal.body.code).toBe("INVALID_TRANSITION");
  });

  it("GET /ambulances returns seeded ambulances", async () => {
    const res = await request(app).get("/ambulances");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0].vehicleNumber).toBe("TS09-AMB-001");
  });

  it("POST /bookings/:id/assign assigns nearest available ambulance and emits booking.assigned", async () => {
    const created = await request(app).post("/bookings").send({
      patientName: "Kavya",
      phone: "+919333333333",
      hospital: "Apollo",
      pickupLat: 17.44,
      pickupLng: 78.49,
      priority: "critical",
    });

    const assignRes = await request(app).post(
      `/bookings/${created.body.id}/assign`
    );
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.status).toBe("assigned");
    expect(assignRes.body.ambulance.vehicleNumber).toBe("TS09-AMB-001");
    expect(typeof assignRes.body.etaMinutes).toBe("number");
    expect(assignRes.body.etaMinutes).toBeGreaterThanOrEqual(1);
    expect(eventPublisher.events).toHaveLength(1);
    expect(eventPublisher.events[0]!.type).toBe("booking.assigned");
    if (eventPublisher.events[0]!.type === "booking.assigned") {
      expect(eventPublisher.events[0]!.etaMinutes).toBe(
        assignRes.body.etaMinutes
      );
    }

    // Re-assigning the same booking returns 409 ALREADY_ASSIGNED
    const secondAssign = await request(app).post(
      `/bookings/${created.body.id}/assign`
    );
    expect(secondAssign.status).toBe(409);
    expect(secondAssign.body.code).toBe("ALREADY_ASSIGNED");

    // Assigning another booking when no ambulances are free returns 409 NO_AMBULANCE_AVAILABLE
    const b2 = await request(app).post("/bookings").send({
      patientName: "Vikram",
      phone: "+919444444444",
      hospital: "KIMS",
      pickupLat: 17.44,
      pickupLng: 78.49,
      priority: "normal",
    });
    const noAmbRes = await request(app).post(`/bookings/${b2.body.id}/assign`);
    expect(noAmbRes.status).toBe(409);
    expect(noAmbRes.body.code).toBe("NO_AMBULANCE_AVAILABLE");
  });

  it("POST /bookings/:id/assign returns 404 for unknown booking", async () => {
    const res = await request(app).post("/bookings/missing-id/assign");
    expect(res.status).toBe(404);
    expect(res.body.code).toBe("NOT_FOUND");
  });

  it("POST /bookings/:id/assign returns INVALID_TRANSITION (409) for completed booking with ambulanceId", async () => {
    const amb = ambulanceRepo.items[0]!;
    bookingRepo.seedBooking({
      id: "b-completed",
      patientName: "Meera",
      phone: "+919555555555",
      hospital: "Apollo",
      pickupLat: 17.44,
      pickupLng: 78.49,
      priority: "normal",
      status: "completed",
      ambulanceId: amb.id,
      ambulance: { ...amb },
      createdAt: new Date("2026-12-12T10:00:00.000Z"),
      updatedAt: new Date("2026-12-12T10:30:00.000Z"),
    });

    const res = await request(app).post("/bookings/b-completed/assign");
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("INVALID_TRANSITION");
  });

  it("GET /reports/daily-summary returns counts by status and average requested->at_pickup minutes", async () => {
    bookingRepo.seedBooking(
      {
        id: "r-1",
        patientName: "Patient A",
        phone: "+919000000001",
        hospital: "Apollo",
        pickupLat: 17.44,
        pickupLng: 78.49,
        priority: "critical",
        status: "at_pickup",
        ambulanceId: "amb-1",
        ambulance: null,
        createdAt: new Date("2026-12-12T10:00:00.000Z"),
        updatedAt: new Date("2026-12-12T10:10:00.000Z"),
      },
      [
        { from: null, to: "requested", at: new Date("2026-12-12T10:00:00.000Z") },
        { from: "en_route", to: "at_pickup", at: new Date("2026-12-12T10:10:00.000Z") },
      ]
    );

    bookingRepo.seedBooking(
      {
        id: "r-2",
        patientName: "Patient B",
        phone: "+919000000002",
        hospital: "KIMS",
        pickupLat: 17.44,
        pickupLng: 78.49,
        priority: "normal",
        status: "requested",
        ambulanceId: null,
        ambulance: null,
        createdAt: new Date("2026-12-12T11:00:00.000Z"),
        updatedAt: new Date("2026-12-12T11:00:00.000Z"),
      },
      [{ from: null, to: "requested", at: new Date("2026-12-12T11:00:00.000Z") }]
    );

    const res = await request(app).get("/reports/daily-summary");
    expect(res.status).toBe(200);
    expect(res.body.date).toBe("2026-12-12");
    expect(res.body.totalBookings).toBe(2);
    expect(res.body.byStatus.at_pickup).toBe(1);
    expect(res.body.byStatus.requested).toBe(1);
    expect(res.body.avgRequestedToAtPickupMinutes).toBe(10);
  });
});
