import { SQSClient } from "@aws-sdk/client-sqs";
import { PrismaClient } from "@prisma/client";
import { InMemoryEventPublisher } from "./adapters/in-memory-event-publisher.js";
import { PrismaAmbulanceRepository } from "./adapters/prisma-ambulance-repository.js";
import { PrismaAssignmentRepository } from "./adapters/prisma-assignment-repository.js";
import { PrismaBookingRepository } from "./adapters/prisma-booking-repository.js";
import { PrismaReportRepository } from "./adapters/prisma-report-repository.js";
import { SqsEventPublisher } from "./adapters/sqs-event-publisher.js";
import { SystemClock } from "./adapters/system-clock.js";
import type { Clock, EventPublisher } from "./ports/index.js";
import { AssignmentService } from "./services/assignment-service.js";
import { BookingService } from "./services/booking-service.js";
import { ReportService } from "./services/report-service.js";

export interface AppContainer {
  bookingService: BookingService;
  assignmentService: AssignmentService;
  reportService: ReportService;
  eventPublisher: EventPublisher;
  clock: Clock;
  prisma?: PrismaClient;
}

export function createContainer(): AppContainer {
  const prisma = new PrismaClient();
  const bookingRepo = new PrismaBookingRepository(prisma);
  const ambulanceRepo = new PrismaAmbulanceRepository(prisma);
  const assignmentRepo = new PrismaAssignmentRepository(prisma);
  const reportRepo = new PrismaReportRepository(prisma);
  const sqsQueueUrl = process.env.SQS_QUEUE_URL;
  const eventPublisher: EventPublisher = sqsQueueUrl
    ? new SqsEventPublisher(
        new SQSClient({
          region: process.env.AWS_REGION ?? "ap-south-1",
          endpoint: process.env.SQS_ENDPOINT,
          credentials:
            process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
              ? {
                  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
                }
              : undefined,
        }),
        sqsQueueUrl
      )
    : new InMemoryEventPublisher();
  const clock = new SystemClock();
  const bookingService = new BookingService(
    bookingRepo,
    ambulanceRepo,
    eventPublisher,
    clock
  );
  const assignmentService = new AssignmentService(
    assignmentRepo,
    eventPublisher,
    clock
  );
  const reportService = new ReportService(reportRepo, clock);

  return {
    bookingService,
    assignmentService,
    reportService,
    eventPublisher,
    clock,
    prisma,
  };
}
