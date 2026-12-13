import {
  DeleteMessageCommand,
  ReceiveMessageCommand,
  type Message,
  type SQSClient,
} from "@aws-sdk/client-sqs";
import { DomainEventSchema } from "../contracts/events.js";
import { buildSmsText } from "./sms-formatter.js";

export type SqsConsumerClient = Pick<SQSClient, "send">;

export interface ConsumerOptions {
  client: SqsConsumerClient;
  queueUrl: string;
  waitTimeSeconds?: number;
  maxNumberOfMessages?: number;
  processedIds?: Set<string>;
  log?: (line: string) => void;
  logError?: (msg: string, err: unknown) => void;
}

const MAX_TRACKED_IDS = 10_000;

function trackEventId(processedIds: Set<string>, eventId: string): void {
  if (processedIds.size >= MAX_TRACKED_IDS) {
    const oldest = processedIds.values().next().value;
    if (oldest !== undefined) {
      processedIds.delete(oldest);
    }
  }
  processedIds.add(eventId);
}

/**
 * Processes a single SQS message: validates JSON payload with Zod, dedupes by eventId
 * for at-least-once delivery idempotency, logs SMS, and deletes the message on success.
 */
export async function processSqsMessage(
  msg: Message,
  opts: Required<
    Pick<ConsumerOptions, "client" | "queueUrl" | "processedIds" | "log">
  >
): Promise<boolean> {
  if (!msg.Body || !msg.ReceiptHandle) {
    return false;
  }

  const parsedJson: unknown = JSON.parse(msg.Body);
  const event = DomainEventSchema.parse(parsedJson);

  if (!opts.processedIds.has(event.eventId)) {
    const text = buildSmsText(event);
    opts.log(`SMS -> ${event.phone}: ${text}`);
    trackEventId(opts.processedIds, event.eventId);
  }

  await opts.client.send(
    new DeleteMessageCommand({
      QueueUrl: opts.queueUrl,
      ReceiptHandle: msg.ReceiptHandle,
    })
  );

  return true;
}

/** Long-polls SQS once and processes each received message independently. */
export async function pollOnce(options: ConsumerOptions): Promise<number> {
  const processedIds = options.processedIds ?? new Set<string>();
  const log = options.log ?? ((line: string) => console.log(line));
  const logError =
    options.logError ?? ((msg: string, err: unknown) => console.error(msg, err));

  const response = await options.client.send(
    new ReceiveMessageCommand({
      QueueUrl: options.queueUrl,
      WaitTimeSeconds: options.waitTimeSeconds ?? 20,
      MaxNumberOfMessages: options.maxNumberOfMessages ?? 10,
    })
  );

  const messages = response.Messages ?? [];
  let handled = 0;

  for (const msg of messages) {
    try {
      const ok = await processSqsMessage(msg, {
        client: options.client,
        queueUrl: options.queueUrl,
        processedIds,
        log,
      });
      if (ok) handled++;
    } catch (err) {
      // Do not delete failed messages so SQS can retry / dead-letter them.
      logError(`Failed to process SQS message ${msg.MessageId ?? "unknown"}:`, err);
    }
  }

  return handled;
}
