import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Dashboard } from "@/components/Dashboard";
import { authOptions } from "@/lib/auth";

export const metadata: Metadata = { title: "My appointments" };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login?callbackUrl=/dashboard");
  if (session.user.role === "staff") redirect("/staff"); // staff have no bookings of their own
  const { slot } = await searchParams;
  return (
    <>
      <h1 className="mb-8 text-3xl font-semibold tracking-tight">Hello, {session.user.name}</h1>
      <Dashboard initialSlotId={typeof slot === "string" ? slot : undefined} />
    </>
  );
}
