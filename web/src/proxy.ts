// Next.js 16 name for middleware.ts: runs before every matched request.
import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { CORRELATION_HEADER, logger } from "@/lib/logger";

export async function proxy(req: NextRequest) {
  // accept only short, plain IDs so a caller cannot inject text into the logs
  const incoming = req.headers.get(CORRELATION_HEADER);
  const correlationId = incoming && /^[\w.-]{1,64}$/.test(incoming) ? incoming : crypto.randomUUID();
  const { pathname, search } = req.nextUrl;
  const log = logger.child({ correlationId });
  log.info({ method: req.method, path: pathname }, "request received");

  const respond = (res: NextResponse) => {
    res.headers.set(CORRELATION_HEADER, correlationId);
    return res;
  };

  const needsStaff = /^\/staff(\/|$)/.test(pathname);
  if (needsStaff || /^\/dashboard(\/|$)/.test(pathname)) {
    const token = await getToken({ req });
    if (!token) {
      log.info({ path: pathname }, "not logged in, redirecting to login");
      const login = new URL("/login", req.url);
      login.searchParams.set("callbackUrl", pathname + search);
      return respond(NextResponse.redirect(login));
    }
    if (needsStaff && token.role !== "staff") {
      log.warn({ path: pathname, role: token.role }, "staff role required");
      return respond(NextResponse.rewrite(new URL("/forbidden", req.url), { status: 403 }));
    }
  }

  const headers = new Headers(req.headers);
  headers.set(CORRELATION_HEADER, correlationId);
  return respond(NextResponse.next({ request: { headers } }));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
