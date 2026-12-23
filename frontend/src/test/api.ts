import { getResponse, type HttpHandler } from "msw";
import { vi } from "vitest";
import { DEMO_EMAIL } from "@/mocks/accounts";
import { createHandlers, createMockState } from "@/mocks/handlers";

type SentRequest = { method: string; path: string; headers: Headers; body: string; keepalive: boolean };

/**
 * Replaces the network with the mock and treats cookies like a browser: HttpOnly ones stay out of
 * document.cookie.
 */
export function mockApi({ signedIn = false, as = DEMO_EMAIL }: { signedIn?: boolean; as?: string } = {}) {
  const state = createMockState();
  let handlers: HttpHandler[] = createHandlers(state);
  const sent: SentRequest[] = [];
  const httpOnly = new Map<string, string>();

  if (signedIn) {
    const account = state.accounts.find(({ profile }) => profile.email === as);
    const session = { id: 0, accountId: account?.profile.id ?? "" };
    state.access.set("access-test", session);
    state.refresh.set("refresh-test", session);
    httpOnly.set("ciolaflix_access", "access-test");
    httpOnly.set("ciolaflix_refresh", "refresh-test");
  }

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    sent.push({
      method: request.method,
      path: url.pathname.replace("/api/v1", "") + url.search,
      headers: new Headers(request.headers),
      body: await request.clone().text(),
      keepalive: request.keepalive,
    });
    const cookies = [...httpOnly].map(([name, value]) => `${name}=${value}`);
    if (typeof document !== "undefined" && document.cookie) cookies.push(document.cookie);
    const headers = new Headers(request.headers);
    if (cookies.length) headers.set("Cookie", cookies.join("; "));

    const response = await getResponse(handlers, new Request(request, { headers }));
    if (!response) throw new Error(`No response defined for ${request.method} ${request.url}`);
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = "", ...attributes] = cookie.split("; ");
      const [name = "", value = ""] = pair.split("=");
      if (!attributes.includes("HttpOnly") && !httpOnly.has(name)) document.cookie = cookie;
      else if (attributes.includes("Max-Age=0")) httpOnly.delete(name);
      else httpOnly.set(name, value);
    }
    return response;
  });

  return {
    state,
    sent,
    httpOnly,
    sentTo: (method: string, path: string) =>
      sent.filter((request) => request.method === method && request.path.split("?")[0] === path),
    /** Takes precedence over the default responses. */
    override: (...added: HttpHandler[]) => {
      handlers = [...added, ...handlers];
    },
  };
}
