import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Staff only" };

export default function Forbidden() {
  return (
    <div className="max-w-xl py-8">
      <p className="font-medium text-brand">403</p>
      <h1 className="mt-1 text-3xl font-semibold">This page is for clinic staff</h1>
      <p className="mt-3 text-muted">Your account does not have the staff role.</p>
      <Link href="/dashboard" className="btn mt-6">Go to my appointments</Link>
    </div>
  );
}
