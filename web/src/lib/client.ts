import type { Booking, Slot, SlotPage } from "./types";

/** An error answer from our route handlers, carrying the API's own message. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body?.message ?? "Something went wrong. Please try again.");
  return body;
}

const send = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export const fetchSlots = async (): Promise<Slot[]> => (await request<SlotPage>("/api/slots")).data;
export const fetchMyBookings = async () => (await request<{ data: Booking[] }>("/api/bookings")).data;
export const createBooking = (resourceId: string) => request<Booking>("/api/bookings", send("POST", { resourceId }));
export const fetchAllBookings = async () => (await request<{ data: Booking[] }>("/api/staff/bookings")).data;
export const updateStatus = (id: string, status: string) =>
  request<Booking>(`/api/staff/bookings/${id}`, send("PATCH", { status }));
