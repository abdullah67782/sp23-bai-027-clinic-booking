import "server-only";
import type { Slot, SlotPage } from "./types";

/** Calls the booking API. Server only: the base URL and access token never reach the browser. */
export function apiFetch(path: string, init: RequestInit & { token?: string; correlationId?: string } = {}) {
  const base = process.env.API_BASE_URL;
  if (!base) throw new Error("API_BASE_URL is not set");
  const { token, correlationId, headers, ...rest } = init;
  return fetch(base.replace(/\/$/, "") + path, {
    signal: AbortSignal.timeout(15_000),
    ...rest,
    headers: {
      ...(rest.body ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(correlationId ? { "x-correlation-id": correlationId } : {}),
      ...headers,
    },
  });
}

/** Always fresh: used by the server-rendered list and the booking form. */
export async function getSlots(params: { page: number; limit: number; q?: string }, correlationId?: string) {
  const query = new URLSearchParams({ page: String(params.page), limit: String(params.limit), q: params.q ?? "" });
  const res = await apiFetch(`/resources?${query}`, { cache: "no-store", correlationId });
  if (!res.ok) throw new Error(`Slot list failed with ${res.status}`);
  return (await res.json()) as SlotPage;
}

/** Cached for 60 seconds: used by the ISR detail page. Null means the API answered 404. */
export async function getSlot(id: string): Promise<Slot | null> {
  const res = await apiFetch(`/resources/${encodeURIComponent(id)}`, { next: { revalidate: 60 } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Slot detail failed with ${res.status}`);
  return res.json();
}
