import { SendMessageCommand } from "@aws-sdk/client-sqs";
import { describe, expect, it } from "vitest";
import type { DomainEvent, EventPublisher } from "../ports/index.js";
import { InMemoryEventPublisher } from "./in-memory-event-publisher.js";
import { SqsEventPublisher, type SqsSender } from "./sqs-event-publisher.js";

function runPublisherContractTests(
  name: string,
  createSubject: () => {
    publisher: EventPublisher;
    getPublished: () => DomainEvent[];
  }
): void {
  describe(`EventPublisher contract (${name})`, () => {
    it("publishes booking.assigned event", async () => {
      const { publisher, getPublished } = createSubject();
      const event: DomainEvent = {
        type: "booking.assigned",
        eventId: "evt-1",
        bookingId: "bk-1",
        patientName: "Aarav",
        phone: "+919876543210",
        ambulanceVehicleNumber: "TS09-AMB-001",
        occurredAt: "2026-12-12T10:00:00.000Z",
        etaMinutes: 8,
      };

      await publisher.publish(event);
      expect(getPublished()).toEqual([event]);
    });

    it("publishes booking.completed event", async () => {
      const { publisher, getPublished } = createSubject();
      const event: DomainEvent = {
        type: "booking.completed",
        eventId: "evt-2",
        bookingId: "bk-1",
        patientName: "Aarav",
        phone: "+919876543210",
        ambulanceVehicleNumber: "TS09-AMB-001",
        occurredAt: "2026-12-12T10:30:00.000Z",
      };

      await publisher.publish(event);
      expect(getPublished()).toEqual([event]);
    });
  });
}

runPublisherContractTests("InMemoryEventPublisher", () => {
  const publisher = new InMemoryEventPublisher();
  return {
    publisher,
    getPublished: () => publisher.events,
  };
});

runPublisherContractTests("SqsEventPublisher", () => {
  const sent: DomainEvent[] = [];
  const fakeSqs: SqsSender = {
    send: (async (command: unknown) => {
      if (command instanceof SendMessageCommand && command.input.MessageBody) {
        sent.push(JSON.parse(command.input.MessageBody) as DomainEvent);
      }
      return {};
    }) as SqsSender["send"],
  };

  const publisher = new SqsEventPublisher(
    fakeSqs,
    "http://localhost:4566/000000000000/rapiddispatch-notifications"
  );

  return {
    publisher,
    getPublished: () => sent,
  };
});
