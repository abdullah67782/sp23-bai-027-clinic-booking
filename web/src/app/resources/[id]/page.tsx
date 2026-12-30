import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/Badge";
import { getSlot, getSlots } from "@/lib/api";
import { formatDay, formatRange } from "@/lib/format";

// ISR: served from the cache and rebuilt at most once a minute.
export const revalidate = 60;

/** Prebuilds the next slots. Other ids are rendered on first visit and then cached. */
export async function generateStaticParams() {
  try {
    return (await getSlots({ page: 1, limit: 20 })).data.map(({ id }) => ({ id }));
  } catch {
    return []; // the API being offline must not fail the build
  }
}

export async function generateMetadata({ params }: PageProps<"/resources/[id]">): Promise<Metadata> {
  const slot = await getSlot((await params).id);
  return { title: slot ? `${slot.doctorName}, ${formatDay(slot.startTime)}` : "Slot not found" };
}

export default async function SlotPage({ params }: PageProps<"/resources/[id]">) {
  const slot = await getSlot((await params).id);
  if (!slot) notFound();

  const rows = [
    ["Date", formatDay(slot.startTime)],
    ["Time", `${formatRange(slot.startTime, slot.endTime)} (Pakistan time)`],
    ["Place", slot.location],
  ];
  return (
    <>
      <Link href="/resources" className="text-brand hover:underline">Back to clinic slots</Link>
      <div className="panel mt-4 max-w-xl">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">{slot.doctorName}</h1>
          <Badge value={slot.available ? "available" : "taken"} />
        </div>
        <dl className="mt-5 grid grid-cols-[5rem_1fr] gap-y-2">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {slot.available ? (
          <Link href={`/dashboard?slot=${slot.id}`} className="btn mt-6">Book this slot</Link>
        ) : (
          <p className="mt-6 text-muted">This slot can no longer be booked. Please choose another one.</p>
        )}
      </div>
    </>
  );
}
