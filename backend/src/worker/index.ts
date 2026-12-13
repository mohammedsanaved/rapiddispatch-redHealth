import "dotenv/config";
import { SQSClient } from "@aws-sdk/client-sqs";
import { pollOnce } from "./notification-consumer.js";

const queueUrl = process.env.SQS_QUEUE_URL;
if (!queueUrl) {
  console.error("SQS_QUEUE_URL is required to run notification worker.");
  process.exit(1);
}

const client = new SQSClient({
  region: process.env.AWS_REGION ?? "ap-south-1",
  endpoint: process.env.SQS_ENDPOINT,
  credentials:
    process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
      ? {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        }
      : undefined,
});

const processedIds = new Set<string>();
let running = true;

process.on("SIGINT", () => {
  running = false;
});
process.on("SIGTERM", () => {
  running = false;
});

async function run(): Promise<void> {
  console.log(`Notification worker polling ${queueUrl}`);
  while (running) {
    try {
      await pollOnce({ client, queueUrl: queueUrl!, processedIds });
    } catch (err) {
      console.error("Worker poll error:", err);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  console.log("Notification worker stopped.");
}

void run();
