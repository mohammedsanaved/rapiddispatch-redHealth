import { SendMessageCommand, type SQSClient } from "@aws-sdk/client-sqs";
import type { DomainEvent, EventPublisher } from "../ports/index.js";

export type SqsSender = Pick<SQSClient, "send">;

export class SqsEventPublisher implements EventPublisher {
  constructor(
    private readonly client: SqsSender,
    private readonly queueUrl: string
  ) {}

  async publish(event: DomainEvent): Promise<void> {
    await this.client.send(
      new SendMessageCommand({
        QueueUrl: this.queueUrl,
        MessageBody: JSON.stringify(event),
      })
    );
  }
}
