import Link from "next/link";

// SSG: no request data and no fetch, so this is built once as plain HTML.
export const dynamic = "force-static";

const steps = [
  ["Find a slot", "Search by doctor or room and see which visits are still open."],
  ["Book it", "Log in as a student and reserve the visit. Each slot takes one appointment."],
  ["Get confirmed", "Clinic staff confirm your request, and your appointment list shows the new status."],
];

export default function Home() {
  return (
    <>
      <section className="max-w-2xl py-6">
        <h1 className="text-4xl font-semibold tracking-tight text-balance">See a campus doctor without the queue</h1>
        <p className="mt-4 text-lg text-muted">
          The medical centre publishes its visits as short time slots. Pick one that suits your timetable and book it online.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/resources" className="btn">Browse clinic slots</Link>
          <Link href="/dashboard" className="btn-quiet">My appointments</Link>
        </div>
      </section>
      <section aria-labelledby="how" className="mt-10 border-t border-line pt-8">
        <h2 id="how" className="text-xl font-semibold">How booking works</h2>
        <ol className="mt-5 grid gap-6 md:grid-cols-3">
          {steps.map(([title, text]) => (
            <li key={title}>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
