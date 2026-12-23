import { routing } from "@/i18n/routing";

const AUTH_PAGES = ["/login", "/signup"];
const LOCALE_PREFIX = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);

/**
 * Accepts only paths of this site and returns the path without the language, because the router adds it. Everything else,
 * including `//host` and `/\host`, which browsers treat as external sites, leads to the home page.
 */
export function safeNext(value: string | null | undefined): string {
  if (!value?.startsWith("/")) return "/";
  const base = "http://internal.invalid";
  let url: URL;
  try {
    url = new URL(value, base);
  } catch {
    return "/";
  }
  if (url.origin !== base) return "/";
  const pathname = url.pathname.replace(LOCALE_PREFIX, "") || "/";
  if (pathname.startsWith("//") || AUTH_PAGES.includes(pathname)) return "/";
  return `${pathname}${url.search}`;
}

export function loginHref(next: string) {
  const target = safeNext(next);
  return target === "/" ? "/login" : { pathname: "/login", query: { next: target } };
}
