import { NextResponse } from "next/server";
import { getSlots } from "@/lib/api";
import { problem } from "@/lib/forward";
import { requestLogger } from "@/lib/logger";

/** Slot choices for the booking form. Public, like the API endpoint behind it. */
export async function GET() {
  const { log, correlationId } = await requestLogger();
  try {
    return NextResponse.json(await getSlots({ page: 1, limit: 100 }, correlationId));
  } catch (err) {
    log.error({ err }, "slot list failed");
    return problem(502, "API_UNAVAILABLE", "The clinic slots could not be loaded.");
  }
}
