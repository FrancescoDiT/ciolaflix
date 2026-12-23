import createClient from "openapi-fetch";
import type { paths } from "./schema";
import { sessionFetch } from "./session-fetch";

const origin = typeof window === "undefined" ? "http://localhost" : window.location.origin;

/** Client del browser: stessa origine, cookie HttpOnly gestiti dal browser, CSRF e refresh in sessionFetch. */
export const api = createClient<paths>({
  baseUrl: `${origin}/api/v1`,
  credentials: "same-origin",
  fetch: sessionFetch,
});
