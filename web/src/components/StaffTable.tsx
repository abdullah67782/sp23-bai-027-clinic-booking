"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAllBookings, updateStatus } from "@/lib/client";
import { formatDay, formatRange } from "@/lib/format";
import type { BookingStatus } from "@/lib/types";
import { Badge } from "./Badge";

// the API enforces the same forward-only rule; this only decides which buttons to show
const actions: Record<BookingStatus, { status: BookingStatus; label: string }[]> = {
  pending: [{ status: "confirmed", label: "Confirm" }, { status: "cancelled", label: "Cancel" }],
  confirmed: [{ status: "completed", label: "Complete" }, { status: "cancelled", label: "Cancel" }],
  completed: [],
  cancelled: [],
};

export function StaffTable() {
  const queryClient = useQueryClient();
  const bookings = useQuery({ queryKey: ["bookings", "all"], queryFn: fetchAllBookings });
  const change = useMutation({
    mutationFn: (v: { id: string; status: BookingStatus }) => updateStatus(v.id, v.status),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["bookings", "all"] }),
  });

  if (bookings.isPending) return <p role="status" className="text-muted">Loading appointments…</p>;
  if (bookings.isError) return <p role="alert" className="alert">{bookings.error.message}</p>;
  if (bookings.data.length === 0) return <p className="panel text-muted">No student has booked a slot yet.</p>;

  return (
    <div className="space-y-4">
      {change.isError && <p role="alert" className="alert">{change.error.message}</p>}
      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full text-left">
          <thead className="border-b border-line text-sm text-muted">
            <tr>{["Student", "Visit", "Status", "Actions"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {bookings.data.map((b) => (
              <tr key={b.id}>
                <td className="px-4 py-3 font-medium">{b.studentName}</td>
                <td className="px-4 py-3">
                  {b.doctorName}
                  <span className="block text-sm text-muted">{formatDay(b.startTime)}, {formatRange(b.startTime, b.endTime)}</span>
                </td>
                <td className="px-4 py-3"><Badge value={b.status} /></td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    {actions[b.status].map((a) => (
                      <button key={a.status} type="button" className="btn-quiet" disabled={change.isPending}
                        onClick={() => change.mutate({ id: b.id, status: a.status })}>
                        {a.label}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
