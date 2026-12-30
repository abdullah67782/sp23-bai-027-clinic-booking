import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const target = (await searchParams).callbackUrl;
  // only paths on this site, so the link cannot send people elsewhere after login
  const callbackUrl = typeof target === "string" && /^\/(?![/\\])/.test(target) ? target : "/dashboard";
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-5 text-3xl font-semibold tracking-tight">Log in</h1>
      <LoginForm callbackUrl={callbackUrl} />
    </div>
  );
}
