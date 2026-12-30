import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";
import { forward, problem } from "@/lib/forward";

export async function GET(req: NextRequest) {
  const auth = await getAuth(req);
  if (!auth) return problem(401, "UNAUTHENTICATED", "Please log in.");
  return forward("/bookings/mine", auth.accessToken);
}

export async function POST(req: NextRequest) {
  const auth = await getAuth(req);
  if (!auth) return problem(401, "UNAUTHENTICATED", "Please log in.");
  const body = await req.json().catch(() => null);
  const resourceId = body?.resourceId;
  const res = await forward("/bookings", auth.accessToken, { method: "POST", body: JSON.stringify({ resourceId }) });
  // the ISR detail page would otherwise show the slot as free for up to a minute
  if (res.status === 201) revalidatePath(`/resources/${resourceId}`);
  return res;
}
