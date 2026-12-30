import Link from "next/link";
import { formatDay, formatRange } from "@/lib/format";
import type { Slot } from "@/lib/types";
import { Badge } from "./Badge";

export function ResourceCard({ slot }: { slot: Slot }) {
  return (
    <article className="panel flex flex-wrap items-center gap-x-6 gap-y-2">
      <div className="w-40">
        <p className="font-semibold">{formatDay(slot.startTime)}</p>
        <p className="text-sm text-muted">{formatRange(slot.startTime, slot.endTime)}</p>
      </div>
      <div className="min-w-48 flex-1">
        <h2 className="font-semibold">
          <Link href={`/resources/${slot.id}`} className="hover:text-brand hover:underline">{slot.doctorName}</Link>
        </h2>
        <p className="text-sm text-muted">{slot.location}</p>
      </div>
      <Badge value={slot.available ? "available" : "taken"} />
    </article>
  );
}
