import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";
import { forward, problem } from "@/lib/forward";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuth(req);
  if (!auth) return problem(401, "UNAUTHENTICATED", "Please log in.");
  if (auth.role !== "staff") return problem(403, "FORBIDDEN", "Only staff can change an appointment.");
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const res = await forward(`/bookings/${encodeURIComponent(id)}/status`, auth.accessToken, {
    method: "PATCH",
    body: JSON.stringify({ status: body?.status }),
  });
  // cancelling frees the slot, so refresh the cached detail pages
  if (res.ok) revalidatePath("/resources/[id]", "page");
  return res;
}
