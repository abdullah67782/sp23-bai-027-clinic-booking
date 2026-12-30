import type { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";
import { forward, problem } from "@/lib/forward";

export async function GET(req: NextRequest) {
  // checked here as well as in the proxy, which does not guard this URL
  const auth = await getAuth(req);
  if (!auth) return problem(401, "UNAUTHENTICATED", "Please log in.");
  if (auth.role !== "staff") return problem(403, "FORBIDDEN", "Only staff can see all appointments.");
  return forward("/bookings", auth.accessToken);
}
