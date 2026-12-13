import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { InMemoryEventPublisher } from "../adapters/in-memory-event-publisher.js";
import { PrismaAssignmentRepository } from "../adapters/prisma-assignment-repository.js";
import { SystemClock } from "../adapters/system-clock.js";
import {
  AlreadyAssignedError,
  NoAmbulanceAvailableError,
} from "../domain/errors.js";
import { AssignmentService } from "./assignment-service.js";

const dbUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

describe("AssignmentService concurrency (real Postgres)", () => {
  let prisma: PrismaClient;
  let service: AssignmentService;
  let publisher: InMemoryEventPublisher;

  beforeAll(async () => {
    prisma = new PrismaClient({
      datasources: dbUrl ? { db: { url: dbUrl } } : undefined,
    });
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.bookingStatusEvent.deleteMany();
    await prisma.booking.deleteMany();
    await prisma.ambulance.deleteMany();

    publisher = new InMemoryEventPublisher();
    service = new AssignmentService(
      new PrismaAssignmentRepository(prisma),
      publisher,
      new SystemClock()
    );
  });

  it("2 bookings + 1 ambulance in parallel -> exactly one succeeds and one gets 409", async () => {
    await prisma.ambulance.create({
      data: {
        vehicleNumber: "TS09-AMB-001",
        type: "ALS",
        status: "available",
        lat: 17.44,
        lng: 78.49,
      },
    });

    const [b1, b2] = await Promise.all([
      prisma.booking.create({
        data: {
          patientName: "Patient 1",
          phone: "+919000000001",
          hospital: "Apollo",
          pickupLat: 17.44,
          pickupLng: 78.49,
          priority: "critical",
        },
      }),
      prisma.booking.create({
        data: {
          patientName: "Patient 2",
          phone: "+919000000002",
          hospital: "Apollo",
          pickupLat: 17.44,
          pickupLng: 78.49,
          priority: "critical",
        },
      }),
    ]);

    const results = await Promise.allSettled([
      service.assign(b1.id),
      service.assign(b2.id),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]!.reason).toBeInstanceOf(NoAmbulanceAvailableError);
  });

  it("same booking assigned twice in parallel -> one succeeds, one gets AlreadyAssignedError", async () => {
    await prisma.ambulance.createMany({
      data: [
        {
          vehicleNumber: "TS09-AMB-001",
          type: "ALS",
          status: "available",
          lat: 17.44,
          lng: 78.49,
        },
        {
          vehicleNumber: "TS09-AMB-002",
          type: "BLS",
          status: "available",
          lat: 17.45,
          lng: 78.5,
        },
      ],
    });

    const booking = await prisma.booking.create({
      data: {
        patientName: "Patient 1",
        phone: "+919000000001",
        hospital: "KIMS",
        pickupLat: 17.44,
        pickupLng: 78.49,
        priority: "urgent",
      },
    });

    const results = await Promise.allSettled([
      service.assign(booking.id),
      service.assign(booking.id),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]!.reason).toBeInstanceOf(AlreadyAssignedError);
  });

  it("10 parallel assigns vs 5 ambulances -> 5 succeed, 5 fail with 409, zero duplicate ambulanceIds", async () => {
    await prisma.ambulance.createMany({
      data: Array.from({ length: 5 }, (_, i) => ({
        vehicleNumber: `TS09-AMB-00${i + 1}`,
        type: i % 2 === 0 ? ("ALS" as const) : ("BLS" as const),
        status: "available" as const,
        lat: 17.4 + i * 0.01,
        lng: 78.4 + i * 0.01,
      })),
    });

    const bookings = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        prisma.booking.create({
          data: {
            patientName: `Patient ${i + 1}`,
            phone: `+91900000001${i}`,
            hospital: "Care",
            pickupLat: 17.42,
            pickupLng: 78.42,
            priority: "normal",
          },
        })
      )
    );

    const results = await Promise.allSettled(
      bookings.map((b) => service.assign(b.id))
    );

    const fulfilled = results.filter(
      (r): r is PromiseFulfilledResult<Awaited<ReturnType<AssignmentService["assign"]>>> =>
        r.status === "fulfilled"
    );
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(5);
    expect(rejected).toHaveLength(5);
    for (const r of rejected) {
      expect(r.reason).toBeInstanceOf(NoAmbulanceAvailableError);
    }

    const assignedAmbulanceIds = fulfilled.map((r) => r.value.ambulanceId);
    expect(new Set(assignedAmbulanceIds).size).toBe(5);
  });
});
