import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";
import { apiFetch } from "./api";
import { requestLogger } from "./logger";

export const authOptions: NextAuthOptions = {
  // the API's access token lives for 8 hours, so the session does too
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Clinic account",
      credentials: { username: { label: "Username" }, password: { label: "Password", type: "password" } },
      async authorize(credentials) {
        const { log, correlationId } = await requestLogger();
        const res = await apiFetch("/auth/login", {
          method: "POST",
          cache: "no-store",
          correlationId,
          body: JSON.stringify({ username: credentials?.username ?? "", password: credentials?.password ?? "" }),
        });
        log.info({ status: res.status }, "login checked with API");
        if (res.status === 401 || res.status === 422) return null;
        if (!res.ok) throw new Error("ServiceUnavailable");
        const { accessToken, user } = await res.json();
        return { id: user.id, name: user.name ?? user.username, role: user.role, accessToken };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.accessToken = user.accessToken;
      }
      return token;
    },
    // the access token stays in the encrypted, HttpOnly cookie and is not copied to the session
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.role = token.role;
      return session;
    },
  },
};

/** Role and API token of the caller, read from the encrypted cookie. */
export const getAuth = (req: NextRequest) => getToken({ req });
