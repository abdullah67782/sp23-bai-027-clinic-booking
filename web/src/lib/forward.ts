import "server-only";
import { NextResponse } from "next/server";
import { apiFetch } from "./api";
import { requestLogger } from "./logger";

export const problem = (status: number, code: string, message: string) =>
  NextResponse.json({ code, message }, { status });

/** Sends a signed-in request on to the API and returns its status and body unchanged. */
export async function forward(path: string, token: string, init: { method?: string; body?: string } = {}) {
  const { log, correlationId } = await requestLogger();
  const method = init.method ?? "GET";
  log.info({ method, path }, "calling API");
  try {
    const res = await apiFetch(path, { ...init, token, correlationId, cache: "no-store" });
    const body = await res.json();
    log.info({ method, path, status: res.status }, "API responded");
    return NextResponse.json(body, { status: res.status });
  } catch (err) {
    log.error({ method, path, err }, "API call failed");
    return problem(502, "API_UNAVAILABLE", "The booking service did not respond. Please try again.");
  }
}
