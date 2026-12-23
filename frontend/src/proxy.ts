import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";
import { contentSecurityPolicy } from "./lib/csp";

/** They have no language in the path: it comes from the page that shows them, with ?lang=. */
const PLAYER_PAGES = /^\/embed(\/|$)/;

const handleLocale = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const isPlayerPage = PLAYER_PAGES.test(request.nextUrl.pathname);
  const policy = contentSecurityPolicy({
    nonce,
    mediaOrigins: process.env.MEDIA_ORIGINS,
    streamingDomain: process.env.NEXT_PUBLIC_STREAMING_DOMAIN,
    development: process.env.NODE_ENV === "development",
    canBeFramed: isPlayerPage,
  });

  // Next.js reads the nonce from the request's policy and applies it to its own scripts.
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);

  const response = isPlayerPage
    ? NextResponse.next({ request: { headers } })
    : handleLocale(new NextRequest(request, { headers }));
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/|.*\\..*).*)"],
};
