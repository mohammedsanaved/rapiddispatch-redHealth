import {
  DeleteMessageCommand,
  ReceiveMessageCommand,
  type Message,
} from "@aws-sdk/client-sqs";
import { describe, expect, it } from "vitest";
import { pollOnce, type SqsConsumerClient } from "./notification-consumer.js";

function makeFakeSqs(messages: Message[]) {
  const deletedHandles: string[] = [];

  const client: SqsConsumerClient = {
    send: (async (command: unknown) => {
      if (command instanceof ReceiveMessageCommand) {
        return { Messages: messages };
      }
      if (command instanceof DeleteMessageCommand) {
        if (command.input.ReceiptHandle) {
          deletedHandles.push(command.input.ReceiptHandle);
        }
        return {};
      }
      return {};
    }) as SqsConsumerClient["send"],
  };

  return { client, deletedHandles };
}

describe("notification-consumer", () => {
  const queueUrl = "http://localhost:4566/000000000000/test-queue";

  it("logs SMS and deletes message on valid event", async () => {
    const logs: string[] = [];
    const { client, deletedHandles } = makeFakeSqs([
      {
        MessageId: "m-1",
        ReceiptHandle: "rh-1",
        Body: JSON.stringify({
          type: "booking.assigned",
          eventId: "evt-1",
          bookingId: "bk-1",
          patientName: "Priya",
          phone: "+919111111111",
          ambulanceVehicleNumber: "TS09-AMB-004",
          occurredAt: "2026-12-12T10:00:00.000Z",
        }),
      },
    ]);

    const count = await pollOnce({
      client,
      queueUrl,
      log: (line) => logs.push(line),
    });

    expect(count).toBe(1);
    expect(logs).toEqual([
      "SMS -> +919111111111: RapidDispatch: Ambulance TS09-AMB-004 assigned for Priya.",
    ]);
    expect(deletedHandles).toEqual(["rh-1"]);
  });

  it("deduplicates duplicate eventId deliveries while deleting the duplicate message", async () => {
    const logs: string[] = [];
    const processedIds = new Set<string>();
    const payload = JSON.stringify({
      type: "booking.completed",
      eventId: "evt-dup",
      bookingId: "bk-2",
      patientName: "Rohan",
      phone: "+919222222222",
      ambulanceVehicleNumber: "TS09-AMB-005",
      occurredAt: "2026-12-12T10:30:00.000Z",
    });

    const { client, deletedHandles } = makeFakeSqs([
      { MessageId: "m-1", ReceiptHandle: "rh-1", Body: payload },
      { MessageId: "m-2", ReceiptHandle: "rh-2", Body: payload },
    ]);

    const count = await pollOnce({
      client,
      queueUrl,
      processedIds,
      log: (line) => logs.push(line),
    });

    expect(count).toBe(2);
    expect(logs).toHaveLength(1);
    expect(deletedHandles).toEqual(["rh-1", "rh-2"]);
  });

  it("does not delete malformed messages so SQS can retry", async () => {
    const errors: string[] = [];
    const { client, deletedHandles } = makeFakeSqs([
      {
        MessageId: "m-bad",
        ReceiptHandle: "rh-bad",
        Body: JSON.stringify({ type: "unknown.event" }),
      },
    ]);

    const count = await pollOnce({
      client,
      queueUrl,
      logError: (msg) => errors.push(msg),
    });

    expect(count).toBe(0);
    expect(errors).toHaveLength(1);
    expect(deletedHandles).toEqual([]);
  });
});
