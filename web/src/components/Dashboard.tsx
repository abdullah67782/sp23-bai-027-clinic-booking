"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createBooking, fetchMyBookings, fetchSlots } from "@/lib/client";
import { formatDay, formatRange } from "@/lib/format";
import type { Booking, Slot } from "@/lib/types";
import { Badge } from "./Badge";
import { BookingForm } from "./BookingForm";

const bookingsKey = ["bookings", "mine"];
const slotsKey = ["slots"];

export function Dashboard({ initialSlotId }: { initialSlotId?: string }) {
  const queryClient = useQueryClient();
  const bookings = useQuery({ queryKey: bookingsKey, queryFn: fetchMyBookings });
  const slots = useQuery({ queryKey: slotsKey, queryFn: fetchSlots });

  const book = useMutation({
    mutationFn: (slot: Slot) => createBooking(slot.id),
    // optimistic update: show the appointment before the API has answered
    onMutate: async (slot) => {
      await queryClient.cancelQueries({ queryKey: bookingsKey });
      const previous = queryClient.getQueryData<Booking[]>(bookingsKey);
      const { doctorName, location, startTime, endTime } = slot;
      const draft: Booking = {
        id: `draft-${slot.id}`, slotId: slot.id, status: "pending", createdAt: new Date().toISOString(),
        doctorName, location, startTime, endTime,
      };
      queryClient.setQueryData<Booking[]>(bookingsKey, (old = []) => [draft, ...old]);
      return { previous };
    },
    onError: (_error, _slot, context) => queryClient.setQueryData(bookingsKey, context?.previous),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: bookingsKey }),
        queryClient.invalidateQueries({ queryKey: slotsKey }),
      ]),
  });

  return (
    <div className="grid items-start gap-8 md:grid-cols-[20rem_1fr]">
      <section aria-labelledby="book-heading">
        <h2 id="book-heading" className="mb-3 text-xl font-semibold">Book a slot</h2>
        {slots.isPending && <p role="status" className="text-muted">Loading clinic slots…</p>}
        {slots.isError && <p role="alert" className="alert">{slots.error.message}</p>}
        {slots.data && (
          <BookingForm
            slots={slots.data}
            initialSlotId={initialSlotId}
            pending={book.isPending}
            apiError={book.error?.message}
            onBook={(slot) => book.mutate(slot)}
          />
        )}
      </section>

      <section aria-labelledby="list-heading">
        <h2 id="list-heading" className="mb-3 text-xl font-semibold">Your appointments</h2>
        {bookings.isPending && <p role="status" className="text-muted">Loading your appointments…</p>}
        {bookings.isError && (
          <div role="alert" className="alert flex flex-wrap items-center justify-between gap-3">
            <span>{bookings.error.message}</span>
            <button type="button" onClick={() => bookings.refetch()} className="btn-quiet">Try again</button>
          </div>
        )}
        {bookings.data?.length === 0 && <p className="panel text-muted">No appointments yet. Choose a slot to book your first one.</p>}
        {bookings.data && bookings.data.length > 0 && (
          <ul aria-label="Your appointments" className="space-y-3">
            {bookings.data.map((b) => (
              <li key={b.id} data-slot-id={b.slotId} className={`panel flex flex-wrap items-center justify-between gap-3 ${b.id.startsWith("draft-") ? "opacity-60" : ""}`}>
                <div>
                  <p className="font-semibold">{b.doctorName}</p>
                  <p className="text-sm text-muted">
                    {formatDay(b.startTime)}, {formatRange(b.startTime, b.endTime)}, {b.location}
                  </p>
                </div>
                <Badge value={b.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
