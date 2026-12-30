import Link from "next/link";

export default function SlotNotFound() {
  return (
    <div className="max-w-xl py-8">
      <p className="font-medium text-brand">404</p>
      <h1 className="mt-1 text-3xl font-semibold">We could not find that clinic slot</h1>
      <p className="mt-3 text-muted">It may have been removed by the clinic, or the link may be incomplete.</p>
      <Link href="/resources" className="btn mt-6">See all clinic slots</Link>
    </div>
  );
}
