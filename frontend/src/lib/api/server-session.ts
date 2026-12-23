import "server-only";

import createClient from "openapi-fetch";
import { cookies } from "next/headers";
import { ApiError, unwrap } from "./errors";
import type { paths } from "./schema";
import { backendRequest } from "./server";
import type { UserProfile } from "./types";

const ACCESS_COOKIE = "ciolaflix_access";

/**
 * Role of whoever requests the page, read from the backend. null when it cannot be known: a guest, or a session to renew,
 * which only the browser can do because the refresh cookie does not reach pages. The result is never cached.
 */
export async function getSessionRole(): Promise<UserProfile["role"] | null> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  const client = createClient<paths>(backendRequest({ cache: "no-store" }));
  try {
    return (await unwrap(client.GET("/me", { headers: { Cookie: `${ACCESS_COOKIE}=${token}` } }))).role;
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}
