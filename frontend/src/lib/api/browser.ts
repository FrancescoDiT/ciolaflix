import createClient from "openapi-fetch";
import type { paths } from "./schema";
import { sessionFetch } from "./session-fetch";

const origin = typeof window === "undefined" ? "http://localhost" : window.location.origin;

/** Browser client: same origin, HttpOnly cookies handled by the browser, CSRF and refresh in sessionFetch. */
export const api = createClient<paths>({
  baseUrl: `${origin}/api/v1`,
  credentials: "same-origin",
  fetch: sessionFetch,
});

/** The contract requires the header, but sessionFetch writes its value when sending. */
export const csrf = { header: { "X-XSRF-TOKEN": "" } };
