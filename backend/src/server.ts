import { createServer } from "node:http";
import { createApp } from "./app";
import { env } from "./env";
import { db } from "./db";
import { logger } from "./logger";

// Validate configuration before accepting traffic.
const config = env();
const server = createServer(createApp());
server.listen(config.PORT, () => logger.info("server.listening", { port: config.PORT, env: config.NODE_ENV }));

let closing = false;
async function shutdown(signal: string) {
  if (closing) return;
  closing = true;
  logger.info("server.shutdown", { signal });
  server.close(async () => {
    await db.$disconnect().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("unhandledRejection", (err) => logger.error("process.unhandled_rejection", { err }));
