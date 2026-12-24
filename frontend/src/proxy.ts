import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { safeNext } from "./features/session/safe-next";
import { routing } from "./i18n/routing";
import { ACCESS_COOKIE } from "./lib/api/server";
import { canOpenPages } from "./lib/api/session-check";
import { contentSecurityPolicy } from "./lib/csp";

const handleLocale = createMiddleware(routing);
const LOGIN_PAGES = routing.locales.map((locale) => `/${locale}/login`);

/** The login page is the only one open to everybody. Whoever comes from another one goes back there after the login. */
async function letIn(request: NextRequest, response: NextResponse): Promise<NextResponse> {
  // An address without a language only leads to the one that has it, which comes back here.
  if (response.headers.has("Location")) return response;
  const { pathname, search } = request.nextUrl;
  if (LOGIN_PAGES.includes(pathname) || (await canOpenPages(request.cookies.get(ACCESS_COOKIE)?.value))) return response;

  const login = new URL(`/${pathname.split("/")[1]}/login`, request.url);
  const next = safeNext(`${pathname}${search}`);
  if (next !== "/") login.searchParams.set("next", next);
  return NextResponse.redirect(login);
}

export default async function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy({
    nonce,
    streamingDomain: process.env.NEXT_PUBLIC_STREAMING_DOMAIN,
    development: process.env.NODE_ENV === "development",
  });

  // Next.js reads the nonce from the request's policy and applies it to its own scripts.
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);

  const response = await letIn(request, handleLocale(new NextRequest(request, { headers })));
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  // Everything but the API, the files of Next.js and those of public/, named one by one: a page can have a dot in its address.
  matcher: ["/((?!api/|_next/|favicon-(?:16x16|32x32|48x48)\\.png$).*)"],
};
