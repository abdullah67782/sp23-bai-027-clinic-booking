"use client";

import { useQueryClient } from "@tanstack/react-query";
import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Client Component so that reading the session does not make every page dynamic.
export function NavBar() {
  const { data: session, status } = useSession();
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const role = session?.user.role;
  const links = [
    { href: "/resources", label: "Clinic slots" },
    ...(role === "student" ? [{ href: "/dashboard", label: "My appointments" }] : []),
    ...(role === "staff" ? [{ href: "/staff", label: "Staff" }] : []),
  ];

  async function logout() {
    queryClient.clear();
    await signOut({ callbackUrl: "/" });
  }

  return (
    <header className="border-b border-line bg-white">
      <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="mr-auto text-lg font-semibold text-brand-dark">Campus Clinic</Link>
        {links.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname.startsWith(href) ? "page" : undefined}
            className="py-1 text-muted hover:text-ink aria-[current=page]:font-medium aria-[current=page]:text-brand-dark"
          >
            {label}
          </Link>
        ))}
        {session ? (
          <>
            <span className="text-sm text-muted">{session.user.name} ({role})</span>
            <button type="button" onClick={logout} className="btn-quiet">Log out</button>
          </>
        ) : (
          status === "unauthenticated" && <Link href="/login" className="btn-quiet">Log in</Link>
        )}
      </nav>
    </header>
  );
}
