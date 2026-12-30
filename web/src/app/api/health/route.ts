import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { requestLogger } from "@/lib/logger";

export const dynamic = "force-dynamic";

async function apiIsUp() {
  try {
    const res = await apiFetch("/resources?page=1&limit=1", { cache: "no-store", signal: AbortSignal.timeout(8_000) });
    return res.ok;
  } catch {
    return false;
  }
}

export async function GET() {
  const { log } = await requestLogger();
  log.info("health check started");
  const up = await apiIsUp();
  log[up ? "info" : "error"]({ api: up ? "up" : "down" }, "health check finished");
  return NextResponse.json(
    {
      status: up ? "ok" : "error",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      dependencies: { api: up ? "up" : "down" },
    },
    { status: up ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
