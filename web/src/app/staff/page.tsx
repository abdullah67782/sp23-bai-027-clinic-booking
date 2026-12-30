import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { StaffTable } from "@/components/StaffTable";
import { authOptions } from "@/lib/auth";

export const metadata: Metadata = { title: "Staff" };

export default async function StaffPage() {
  // second check, in case a request ever gets past the proxy
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login?callbackUrl=/staff");
  if (session.user.role !== "staff") redirect("/forbidden");
  return (
    <>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">All appointments</h1>
      <StaffTable />
    </>
  );
}
