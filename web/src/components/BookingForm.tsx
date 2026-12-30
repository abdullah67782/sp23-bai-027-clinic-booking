"use client";

import { useState } from "react";
import { formatDay, formatRange } from "@/lib/format";
import type { Slot } from "@/lib/types";

type Props = {
  slots: Slot[];
  initialSlotId?: string;
  pending?: boolean;
  /** Message from the API, for example when the slot is already taken (409). */
  apiError?: string | null;
  onBook: (slot: Slot) => void;
};

export function BookingForm({ slots, initialSlotId = "", pending = false, apiError, onBook }: Props) {
  const [slotId, setSlotId] = useState(initialSlotId);
  const [validation, setValidation] = useState<string | null>(null);
  const message = validation ?? apiError;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const slot = slots.find((s) => s.id === slotId);
    if (!slot) return setValidation("Choose a clinic slot first.");
    setValidation(null);
    onBook(slot);
  }

  return (
    <form onSubmit={submit} noValidate className="panel space-y-3">
      <label htmlFor="slot" className="block font-medium">Clinic slot</label>
      <select
        id="slot"
        value={slotId}
        onChange={(e) => { setSlotId(e.target.value); setValidation(null); }}
        aria-invalid={Boolean(message)}
        aria-describedby={message ? "slot-error" : undefined}
        className="field"
      >
        <option value="">Select a slot</option>
        {slots.map((s) => (
          <option key={s.id} value={s.id}>
            {`${formatDay(s.startTime)}, ${formatRange(s.startTime, s.endTime)}, ${s.doctorName}${s.available ? "" : " (taken)"}`}
          </option>
        ))}
      </select>
      {message && <p id="slot-error" role="alert" className="alert">{message}</p>}
      <button type="submit" disabled={pending} className="btn w-full">{pending ? "Booking…" : "Book appointment"}</button>
    </form>
  );
}
