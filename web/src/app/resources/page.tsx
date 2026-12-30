import type { Metadata } from "next";
import Link from "next/link";
import { ResourceCard } from "@/components/ResourceCard";
import { getSlots } from "@/lib/api";
import { requestLogger } from "@/lib/logger";

export const metadata: Metadata = { title: "Clinic slots" };
// SSR: rendered for every request, never cached.
export const dynamic = "force-dynamic";

const LIMIT = 8;
const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ResourcesPage({ searchParams }: PageProps<"/resources">) {
  const query = await searchParams;
  const q = first(query.q).trim().slice(0, 100);
  const page = Math.max(1, Math.min(10_000, Number.parseInt(first(query.page), 10) || 1));
  const { log, correlationId } = await requestLogger();
  const { data, meta } = await getSlots({ page, limit: LIMIT, q }, correlationId);
  log.info({ page, results: meta.total }, "slot list rendered");

  const href = (p: number) => `/resources?${new URLSearchParams({ ...(q && { q }), page: String(p) })}`;

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Clinic slots</h1>
      <form action="/resources" role="search" className="mt-5 flex max-w-xl gap-2">
        <label htmlFor="q" className="sr-only">Search by doctor or room</label>
        <input id="q" name="q" type="search" defaultValue={q} key={q} placeholder="Search by doctor or room" className="field" />
        <button type="submit" className="btn">Search</button>
      </form>
      <p className="mt-4 text-muted">
        {meta.total} {meta.total === 1 ? "slot" : "slots"}{q && <> matching “{q}”</>}
      </p>
      {data.length > 0 ? (
        <ul className="mt-3 space-y-3">
          {data.map((slot) => <li key={slot.id}><ResourceCard slot={slot} /></li>)}
        </ul>
      ) : (
        <p className="panel mt-3">
          {meta.total > 0 ? "There is nothing on this page. " : "No upcoming slots found. "}
          <Link href="/resources" className="text-brand underline">Show all slots</Link>
        </p>
      )}
      {meta.totalPages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center gap-4">
          {page > 1 && <Link href={href(page - 1)} className="btn-quiet">Previous</Link>}
          <span className="text-muted">Page {page} of {meta.totalPages}</span>
          {page < meta.totalPages && <Link href={href(page + 1)} className="btn-quiet">Next</Link>}
        </nav>
      )}
    </>
  );
}
