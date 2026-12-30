"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username")).trim();
    const password = String(form.get("password"));
    if (!username || !password) return setError("Enter your username and password.");
    setPending(true);
    setError(null);
    const result = await signIn("credentials", { username, password, redirect: false }).catch(() => null);
    if (result?.ok) return window.location.assign(callbackUrl);
    setPending(false);
    setError(
      result?.error === "CredentialsSignin"
        ? "Wrong username or password."
        : "Login is not available right now. Please try again.",
    );
  }

  return (
    <form onSubmit={submit} noValidate className="panel space-y-4">
      <div>
        <label htmlFor="username" className="mb-1 block font-medium">Username</label>
        <input id="username" name="username" autoComplete="username" className="field" />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block font-medium">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" className="field" />
      </div>
      {error && <p role="alert" className="alert">{error}</p>}
      <button type="submit" disabled={pending} className="btn w-full">{pending ? "Logging in…" : "Log in"}</button>
    </form>
  );
}
