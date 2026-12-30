import pino from "pino";
import { headers } from "next/headers";

export const CORRELATION_HEADER = "x-correlation-id";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: "clinic-web" },
  timestamp: pino.stdTimeFunctions.isoTime,
});

/** Logger for the current request. The proxy has already set the correlation ID header. */
export async function requestLogger() {
  const correlationId = (await headers()).get(CORRELATION_HEADER) ?? "unknown";
  return { log: logger.child({ correlationId }), correlationId };
}
